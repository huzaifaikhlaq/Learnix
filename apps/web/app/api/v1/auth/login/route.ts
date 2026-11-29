import { NextRequest, NextResponse } from 'next/server';
import { TokenEnvelopeSchema } from '@learnix/contracts';
import { setAuthCookies } from '@/lib/server/cookies';
import { callGateway, jsonError, resolveRequestId, verifyCsrfOrigin } from '@/lib/server/gateway';

export async function POST(request: NextRequest) {
  const requestId = resolveRequestId(request);
  const csrfError = verifyCsrfOrigin(request, requestId);
  if (csrfError) return csrfError;

  const result = await callGateway(request, '/api/v1/auth/login', {
    method: 'POST',
    auth: 'none',
  });

  if (!result.ok) {
    return NextResponse.json(
      result.data ?? {
        error: {
          code: 'LOGIN_FAILED',
          message: 'Unable to sign in.',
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
