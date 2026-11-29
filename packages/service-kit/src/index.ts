import { randomUUID } from 'node:crypto';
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

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      requestId: string;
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
  app.use(express.json({ limit: '1mb', type: 'application/json' }));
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

