import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME, clearAuthCookies } from '@/lib/server/cookies';
import { callGateway, resolveRequestId, verifyCsrfOrigin } from '@/lib/server/gateway';

export async function POST(request: NextRequest) {
  const requestId = resolveRequestId(request);
  const csrfError = verifyCsrfOrigin(request, requestId);
  if (csrfError) return csrfError;

  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE_NAME)?.value;
  const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;

  if (!accessToken && !refreshToken) {
    const response = new NextResponse(null, {
      status: 204,
      headers: {
        'Cache-Control': 'private, no-store',
        'X-Request-Id': requestId,
      },
    });
    clearAuthCookies(response);
    return response;
  }

  const body: { accessToken?: string; refreshToken?: string } = {};
  if (accessToken) body.accessToken = accessToken;
  if (refreshToken) body.refreshToken = refreshToken;

  const result = await callGateway(request, '/api/v1/auth/logout', {
    method: 'POST',
    auth: 'none',
    body,
  });

  // Always clear browser cookies on logout, even if Identity is unavailable (report 503).
  if (result.status === 204) {
    const response = new NextResponse(null, {
      status: 204,
      headers: {
        'Cache-Control': 'private, no-store',
        'X-Request-Id': result.requestId,
      },
    });
    clearAuthCookies(response);
    return response;
  }

  const response = NextResponse.json(
    result.data ?? {
      error: {
        code: 'LOGOUT_REVOCATION_UNCONFIRMED',
        message: 'Local cookies cleared, but server session revocation could not be confirmed.',
        requestId: result.requestId,
      },
    },
    {
      status: result.status >= 500 ? 503 : result.status,
      headers: {
        'Cache-Control': 'private, no-store',
        'X-Request-Id': result.requestId,
      },
    },
  );
  clearAuthCookies(response);
  return response;
}
