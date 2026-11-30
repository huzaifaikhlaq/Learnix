import { randomUUID, timingSafeEqual } from 'node:crypto';
import express, {
  type ErrorRequestHandler,
  type Express,
  type Request,
  type RequestHandler,
  type Response,
} from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export type AuthenticatedUser = {
  id: string;
  email: string;
  name: string;
  role: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN';
  active: boolean;
};

export type ServiceAuthConfig = {
  serviceId: 'core' | 'media' | 'billing';
  bffServiceKey: string;
  serviceKey: string;
  serviceKeys: Record<'core' | 'media' | 'billing', string>;
  identityApiUrl: string;
  appOrigin: string;
  fetcher?: typeof fetch;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      requestId: string;
      authenticatedUser?: AuthenticatedUser;
      rawBody?: Buffer;
    }
  }
}

const requestIdPattern = /^(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;

export function createApiApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    const incoming = req.header('x-request-id');
    req.requestId = incoming && requestIdPattern.test(incoming) ? incoming : randomUUID();
    res.setHeader('X-Request-Id', req.requestId);
    res.setHeader('Cache-Control', 'private, no-store');
    next();
  });
  app.use((req, res, next) => {
    const parser = req.method === 'POST' && req.path === '/webhooks/stripe'
      ? express.raw({ limit: '1mb', type: 'application/json', inflate: false })
      : express.json({ limit: '1mb', type: 'application/json' });
    parser(req, res, (error?: unknown) => {
      if (Buffer.isBuffer(req.body)) req.rawBody = req.body;
      next(error);
    });
  });
  return app;
}

export function addHealthRoutes(
  app: Express,
  checkDependencies: () => Promise<void>,
): void {
  app.get('/health/live', (_req, res) => {
    sendData(res, 200, { status: 'ok' });
  });
  app.get('/health/ready', async (_req, res, next) => {
    try {
      await checkDependencies();
      sendData(res, 200, { status: 'ready' });
    } catch {
      next(new HttpError(503, 'DEPENDENCY_UNAVAILABLE', 'Service dependency unavailable.'));
    }
  });
}

export function sendData<T>(res: Response, status: number, data: T): void {
  res.status(status).json({ data });
}

export function asyncRoute(
  handler: (req: Request, res: Response) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    void handler(req, res).catch(next);
  };
}

function constantTimeEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function requireBffCaller(config: ServiceAuthConfig): RequestHandler {
  return (req, _res, next) => {
    const key = req.header('x-service-key');
    if (req.header('x-service-id') !== 'bff' || !key || !constantTimeEqual(key, config.bffServiceKey)) {
      next(new HttpError(401, 'SERVICE_AUTH_REQUIRED', 'Trusted service credentials are required.'));
      return;
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      if (req.header('origin') !== config.appOrigin) {
        next(new HttpError(403, 'ORIGIN_NOT_ALLOWED', 'Request origin is not allowed.'));
        return;
      }
    }
    next();
  };
}

export function requireInternalCaller(
  config: ServiceAuthConfig,
  allowedCallers: ReadonlyArray<'core' | 'media' | 'billing'>,
): RequestHandler {
  return (req, _res, next) => {
    const serviceId = req.header('x-service-id');
    const key = req.header('x-service-key');
    if (
      !serviceId ||
      !allowedCallers.includes(serviceId as 'core' | 'media' | 'billing') ||
      !key ||
      !constantTimeEqual(key, config.serviceKeys[serviceId as 'core' | 'media' | 'billing'])
    ) {
      next(new HttpError(401, 'SERVICE_AUTH_REQUIRED', 'Trusted service credentials are required.'));
      return;
    }
    next();
  };
}

export function requireCurrentUser(
  config: ServiceAuthConfig,
  optional = false,
): RequestHandler {
  return (req, _res, next) => {
    void (async () => {
      const authorization = req.header('authorization');
      const match = authorization?.match(/^Bearer ([^\s]+)$/i);
      if (!match?.[1]) {
        if (optional && !authorization) {
          next();
          return;
        }
        throw new HttpError(401, 'INVALID_ACCESS_TOKEN', 'Access token is required.');
      }

      let response: Awaited<ReturnType<typeof fetch>>;
      try {
        const fetcher = config.fetcher ?? fetch;
        response = await fetcher(`${config.identityApiUrl.replace(/\/$/, '')}/internal/v1/sessions/introspect`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-service-id': config.serviceId,
            'x-service-key': config.serviceKey,
            'x-request-id': req.requestId,
          },
          body: JSON.stringify({ accessToken: match[1] }),
          signal: AbortSignal.timeout(5000),
        });
      } catch {
        throw new HttpError(503, 'IDENTITY_UNAVAILABLE', 'Identity service is temporarily unavailable.');
      }

      const payload = await response.json().catch(() => null) as unknown;
      if (!response.ok) {
        const code =
          typeof payload === 'object' && payload !== null && 'error' in payload &&
          typeof payload.error === 'object' && payload.error !== null && 'code' in payload.error
            ? String(payload.error.code)
            : '';
        if (code === 'SERVICE_AUTH_REQUIRED' || response.status >= 500) {
          throw new HttpError(503, 'IDENTITY_UNAVAILABLE', 'Identity service is temporarily unavailable.');
        }
        throw new HttpError(401, 'INVALID_ACCESS_TOKEN', 'Access token is invalid or inactive.');
      }

      const data =
        typeof payload === 'object' && payload !== null && 'data' in payload ? payload.data : null;
      if (
        typeof data !== 'object' || data === null || !('active' in data) || data.active !== true ||
        !('user' in data) || typeof data.user !== 'object' || data.user === null
      ) {
        throw new HttpError(401, 'SESSION_REVOKED', 'Session is no longer active.');
      }
      const user = data.user as Partial<AuthenticatedUser>;
      if (
        typeof user.id !== 'string' || typeof user.email !== 'string' || typeof user.name !== 'string' ||
        typeof user.active !== 'boolean' || !['STUDENT', 'INSTRUCTOR', 'ADMIN'].includes(String(user.role))
      ) {
        throw new HttpError(503, 'IDENTITY_UNAVAILABLE', 'Identity service returned an invalid response.');
      }
      req.authenticatedUser = user as AuthenticatedUser;
      next();
    })().catch(next);
  };
}

export function addFinalErrorHandlers(app: Express): void {
  app.use((_req, _res, next) => {
    next(new HttpError(404, 'NOT_FOUND', 'Route not found.'));
  });

  const errorHandler: ErrorRequestHandler = (error: unknown, req, res, _next) => {
    void _next;
    let status = 500;
    let code = 'INTERNAL_ERROR';
    let message = 'An unexpected error occurred.';
    let details: unknown;

    if (error instanceof HttpError) {
      status = error.status;
      code = error.code;
      message = error.message;
      details = error.details;
    } else if (error instanceof ZodError) {
      status = 400;
      code = 'VALIDATION_ERROR';
      message = 'Request validation failed.';
      details = error.issues.map((issue) => ({
        path: issue.path.join('.'),
        code: issue.code,
        message: issue.message,
      }));
    } else if (typeof error === 'object' && error !== null && 'type' in error) {
      const type = String((error as { type?: unknown }).type);
      if (type === 'entity.too.large') {
        status = 413;
        code = 'PAYLOAD_TOO_LARGE';
        message = 'Request body is too large.';
      } else if (type === 'entity.parse.failed') {
        status = 400;
        code = 'INVALID_JSON';
        message = 'Request body must be valid JSON.';
      }
    }

    const body: { code: string; message: string; requestId: string; details?: unknown } = {
      code,
      message,
      requestId: req.requestId ?? randomUUID(),
    };
    if (details !== undefined) body.details = details;
    res.status(status).json({ error: body });
  };
  app.use(errorHandler);
}

