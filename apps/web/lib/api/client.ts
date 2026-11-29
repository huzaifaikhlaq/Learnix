import type { User } from '@/types/api';

export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly requestId?: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

let inFlightRefresh: Promise<User | null> | null = null;

async function performRefresh(): Promise<User | null> {
  const res = await fetch('/api/v1/auth/refresh', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: '{}',
    cache: 'no-store',
  });

  if (!res.ok) {
    return null;
  }

  const json = (await res.json().catch(() => null)) as { data?: User } | null;
  return json?.data ?? null;
}

export async function refreshSessionSingleFlight(): Promise<User | null> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  const execute = async (): Promise<User | null> => {
    if (typeof navigator !== 'undefined' && 'locks' in navigator && navigator.locks) {
      return navigator.locks.request('learnix-auth-refresh', async () => performRefresh());
    }
    return performRefresh();
  };

  inFlightRefresh = execute().finally(() => {
    inFlightRefresh = null;
  });

  return inFlightRefresh;
}

export type ApiFetchOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  retryOnExpired?: boolean;
};

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const retryOnExpired = options.retryOnExpired ?? true;

  const execute = async (): Promise<Response> => {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    let body: string | undefined;
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.body);
    } else if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
      headers['Content-Type'] = 'application/json';
      body = '{}';
    }

    return fetch(path, {
      method,
      credentials: 'same-origin',
      headers,
      ...(body !== undefined ? { body } : {}),
      cache: 'no-store',
      ...(options.signal ? { signal: options.signal } : {}),
    });
  };

  let res = await execute();

  if (res.status === 401 && retryOnExpired && !path.startsWith('/api/v1/auth/')) {
    const errJson = (await res.clone().json().catch(() => null)) as {
      error?: { code?: string };
    } | null;
    if (errJson?.error?.code === 'ACCESS_TOKEN_EXPIRED') {
      const refreshed = await refreshSessionSingleFlight();
      if (refreshed) {
        res = await execute();
      }
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const json = (await res.json().catch(() => null)) as
    | { data?: T; error?: { code?: string; message?: string; details?: unknown; requestId?: string } }
    | null;

  if (!res.ok) {
    const code = json?.error?.code ?? `HTTP_${res.status}`;
    const message = json?.error?.message ?? 'Request failed.';
    const requestId = json?.error?.requestId ?? res.headers.get('x-request-id') ?? undefined;
    throw new ApiClientError(res.status, code, message, requestId, json?.error?.details);
  }

  if (!json || !('data' in json)) {
    throw new ApiClientError(res.status, 'INVALID_RESPONSE', 'Unexpected response format.');
  }

  return json.data as T;
}
