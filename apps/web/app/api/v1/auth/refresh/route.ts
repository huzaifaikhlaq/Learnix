import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { TokenEnvelopeSchema } from '@learnix/contracts';
import { REFRESH_COOKIE_NAME, clearAuthCookies, setAuthCookies } from '@/lib/server/cookies';
import { callGateway, jsonError, resolveRequestId, verifyCsrfOrigin } from '@/lib/server/gateway';

export async function POST(request: NextRequest) {
  const requestId = resolveRequestId(request);
  const csrfError = verifyCsrfOrigin(request, requestId);
  if (csrfError) return csrfError;

  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;
  if (!refreshToken) {
    return jsonError(401, 'INVALID_REFRESH_TOKEN', 'Refresh session is missing.', requestId);
  }

  const result = await callGateway(request, '/api/v1/auth/refresh', {
    method: 'POST',
    auth: 'none',
    body: { refreshToken },
  });

  if (!result.ok) {
    const response = NextResponse.json(
      result.data ?? {
        error: {
          code: 'INVALID_REFRESH_TOKEN',
          message: 'Session refresh failed.',
          requestId: result.requestId,
        },
      },
      {
        status: result.status,
        headers: {
          'Cache-Control': 'private, no-store',
          'X-Request-Id': result.requestId,
        },
      },
    );
    if (result.status === 401) {
      clearAuthCookies(response);
    }
    return response;
  }

  const rawData =
    typeof result.data === 'object' && result.data !== null && 'data' in result.data
      ? (result.data as { data: unknown }).data
      : null;
  const parsed = TokenEnvelopeSchema.safeParse(rawData);
  if (!parsed.success) {
    return jsonError(502, 'INVALID_TOKEN_ENVELOPE', 'Invalid identity response.', result.requestId);
  }

  const response = NextResponse.json(
    { data: parsed.data.user },
    {
      status: 200,
      headers: {
        'Cache-Control': 'private, no-store',
        'X-Request-Id': result.requestId,
      },
    },
  );
  setAuthCookies(response, parsed.data);
  return response;
}
