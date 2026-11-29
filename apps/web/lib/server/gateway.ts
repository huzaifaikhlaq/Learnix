import 'server-only';
import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { UserSchema, type User } from '@/types/api';
import { ACCESS_COOKIE_NAME, clearAuthCookies } from './cookies';
import { getAppOrigin, getBffServiceKey, getGatewayUrl } from './env';

const REQUEST_ID_RE =
  /^(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;

export function resolveRequestId(request?: NextRequest): string {
  const incoming = request?.headers.get('x-request-id');
  return incoming && REQUEST_ID_RE.test(incoming) ? incoming : randomUUID();
}

export function jsonError(
  status: number,
  code: string,
  message: string,
  requestId: string,
  details?: unknown,
): NextResponse {
  const body: { error: { code: string; message: string; requestId: string; details?: unknown } } = {
    error: {
      code,
      message,
      requestId,
    },
  };
  if (details !== undefined) body.error.details = details;
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Request-Id': requestId,
    },
  });
}

export function verifyCsrfOrigin(request: NextRequest, requestId: string): NextResponse | null {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    return null;
  }
  const expectedOrigin = getAppOrigin();
  const origin = request.headers.get('origin');
  if (origin) {
    if (origin !== expectedOrigin) {
      return jsonError(403, 'ORIGIN_NOT_ALLOWED', 'Request origin is not allowed.', requestId);
    }
    return null;
  }
  // Fallback: verify Referer origin if Origin was omitted by a same-origin client.
  const referer = request.headers.get('referer');
  if (referer) {
    try {
      if (new URL(referer).origin === expectedOrigin) {
        return null;
      }
    } catch {
      return jsonError(403, 'ORIGIN_NOT_ALLOWED', 'Request origin is not allowed.', requestId);
    }
  }
  // In strict browser mutations, reject requests missing both Origin and matching Referer.
  return jsonError(403, 'ORIGIN_NOT_ALLOWED', 'Origin header is required for mutations.', requestId);
}

export type GatewayAuthMode = 'required' | 'optional' | 'none';

export type GatewayCallOptions = {
  method?: string;
  body?: unknown;
  auth?: GatewayAuthMode;
  timeoutMs?: number;
  cacheControl?: string;
};

export async function callGateway(
  request: NextRequest | undefined,
  targetPath: string,
  options: GatewayCallOptions = {},
): Promise<{
  ok: boolean;
  status: number;
  requestId: string;
  data: unknown;
  rawResponse: Response | null;
}> {
  const requestId = resolveRequestId(request);
  const authMode = options.auth ?? 'required';
  const method = options.method ?? request?.method ?? 'GET';
  const timeoutMs = options.timeoutMs ?? 12_000;

  let bffKey: string;
  let gatewayUrl: string;
  try {
    bffKey = getBffServiceKey();
    gatewayUrl = getGatewayUrl();
  } catch {
    return {
      ok: false,
      status: 503,
      requestId,
      data: {
        error: {
          code: 'BFF_MISCONFIGURED',
          message: 'Frontend gateway configuration is incomplete.',
          requestId,
        },
      },
      rawResponse: null,
    };
  }

  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE_NAME)?.value;

  if (authMode === 'required' && !accessToken) {
    return {
      ok: false,
      status: 401,
      requestId,
      data: {
        error: {
          code: 'INVALID_ACCESS_TOKEN',
          message: 'Authentication is required.',
          requestId,
        },
      },
      rawResponse: null,
    };
  }

  const headers = new Headers();
  headers.set('X-Service-Id', 'bff');
  headers.set('X-Service-Key', bffKey);
  headers.set('X-Request-Id', requestId);
  headers.set('Accept', 'application/json');

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers.set('Origin', getAppOrigin());
  }

  if (authMode !== 'none' && accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  let bodyString: string | undefined;
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
    bodyString = JSON.stringify(options.body);
  } else if (request && !['GET', 'HEAD', 'DELETE'].includes(method)) {
    const contentType = request.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const text = await request.text();
      if (text.length > 1024 * 1024) {
        return {
          ok: false,
          status: 413,
          requestId,
          data: {
            error: {
              code: 'PAYLOAD_TOO_LARGE',
              message: 'Request body exceeds 1 MiB limit.',
              requestId,
            },
          },
          rawResponse: null,
        };
      }
      if (text.trim().length > 0) {
        headers.set('Content-Type', 'application/json');
        bodyString = text;
      } else {
        headers.set('Content-Type', 'application/json');
        bodyString = '{}';
      }
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const upstream = await fetch(`${gatewayUrl}${targetPath}`, {
      method,
      headers,
      ...(bodyString !== undefined ? { body: bodyString } : {}),
      cache: 'no-store',
      signal: controller.signal,
    });
    const resolvedReqId = upstream.headers.get('x-request-id') ?? requestId;

    if (upstream.status === 204) {
      return {
        ok: true,
        status: 204,
        requestId: resolvedReqId,
        data: null,
        rawResponse: upstream,
      };
    }

    const contentType = upstream.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
      const json = (await upstream.json().catch(() => null)) as unknown;
      return {
        ok: upstream.ok,
        status: upstream.status,
        requestId: resolvedReqId,
        data: json,
        rawResponse: upstream,
      };
    }

    return {
      ok: upstream.ok,
      status: upstream.status,
      requestId: resolvedReqId,
      data: null,
      rawResponse: upstream,
    };
  } catch {
    return {
      ok: false,
      status: 503,
      requestId,
      data: {
        error: {
          code: 'GATEWAY_UNAVAILABLE',
          message: 'Upstream API gateway is temporarily unavailable.',
          requestId,
        },
      },
      rawResponse: null,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function proxyGatewayJson(
  request: NextRequest,
  targetPath: string,
  options: GatewayCallOptions = {},
): Promise<NextResponse> {
  const requestId = resolveRequestId(request);
  const csrfError = verifyCsrfOrigin(request, requestId);
  if (csrfError) return csrfError;

  const result = await callGateway(request, targetPath, options);
  const headers = new Headers({
    'Cache-Control': options.cacheControl ?? 'private, no-store',
    'X-Request-Id': result.requestId,
  });

  if (result.status === 204) {
    return new NextResponse(null, { status: 204, headers });
  }

  const payload =
    result.data ??
    ({
      error: {
        code: result.ok ? 'INVALID_UPSTREAM_RESPONSE' : 'GATEWAY_ERROR',
        message: 'Unexpected response from upstream service.',
        requestId: result.requestId,
      },
    } satisfies Record<string, unknown>);

  const response = NextResponse.json(payload, { status: result.status, headers });
  // Clear stale access cookie if Identity says session is revoked/invalid (not merely expired).
  if (
    result.status === 401 &&
    typeof result.data === 'object' &&
    result.data !== null &&
    'error' in result.data
  ) {
    const errCode = (result.data as { error?: { code?: string } }).error?.code;
    if (errCode === 'SESSION_REVOKED' || errCode === 'REFRESH_REUSED') {
      clearAuthCookies(response);
    }
  }
  return response;
}

export async function proxyGatewayBinary(
  request: NextRequest,
  targetPath: string,
  acceptHeader: string,
): Promise<NextResponse> {
  const requestId = resolveRequestId(request);
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE_NAME)?.value;
  if (!accessToken) {
    return jsonError(401, 'INVALID_ACCESS_TOKEN', 'Authentication is required.', requestId);
  }

  let bffKey: string;
  let gatewayUrl: string;
  try {
    bffKey = getBffServiceKey();
    gatewayUrl = getGatewayUrl();
  } catch {
    return jsonError(503, 'BFF_MISCONFIGURED', 'Gateway configuration is incomplete.', requestId);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);

  try {
    const upstream = await fetch(`${gatewayUrl}${targetPath}`, {
      method: 'GET',
      headers: {
        'X-Service-Id': 'bff',
        'X-Service-Key': bffKey,
        'X-Request-Id': requestId,
        Authorization: `Bearer ${accessToken}`,
        Accept: acceptHeader,
      },
      cache: 'no-store',
      signal: controller.signal,
    });

    const resolvedReqId = upstream.headers.get('x-request-id') ?? requestId;
    if (!upstream.ok) {
      const errData = (await upstream.json().catch(() => null)) ?? {
        error: {
          code: 'UPSTREAM_ERROR',
          message: 'Unable to fetch requested resource.',
          requestId: resolvedReqId,
        },
      };
      return NextResponse.json(errData, {
        status: upstream.status,
        headers: {
          'Cache-Control': 'private, no-store',
          'X-Request-Id': resolvedReqId,
        },
      });
    }

    const headers = new Headers({
      'Cache-Control': 'private, no-store',
      'X-Request-Id': resolvedReqId,
      'Content-Type': upstream.headers.get('content-type') ?? acceptHeader,
    });
    const disposition = upstream.headers.get('content-disposition');
    if (disposition) {
      headers.set('Content-Disposition', disposition);
    }

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers,
    });
  } catch {
    return jsonError(503, 'GATEWAY_UNAVAILABLE', 'Upstream gateway is unavailable.', requestId);
  } finally {
    clearTimeout(timer);
  }
}

export type ServerSessionResult =
  | { status: 'authenticated'; user: User }
  | { status: 'expired' }
  | { status: 'unauthenticated' }
  | { status: 'unavailable' };

export async function getServerSession(): Promise<ServerSessionResult> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE_NAME)?.value;
  if (!accessToken) {
    return { status: 'unauthenticated' };
  }

  const res = await callGateway(undefined, '/api/v1/auth/me', {
    method: 'GET',
    auth: 'required',
    timeoutMs: 6000,
  });

  if (res.ok && typeof res.data === 'object' && res.data !== null && 'data' in res.data) {
    const parsed = UserSchema.safeParse((res.data as { data: unknown }).data);
    if (parsed.success) {
      return { status: 'authenticated', user: parsed.data };
    }
  }

  if (res.status === 401 && typeof res.data === 'object' && res.data !== null && 'error' in res.data) {
    const code = (res.data as { error?: { code?: string } }).error?.code;
    if (code === 'ACCESS_TOKEN_EXPIRED') {
      return { status: 'expired' };
    }
    return { status: 'unauthenticated' };
  }

  if (res.status >= 500) {
    return { status: 'unavailable' };
  }

  return { status: 'unauthenticated' };
}
