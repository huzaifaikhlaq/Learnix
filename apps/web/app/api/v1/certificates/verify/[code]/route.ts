import { NextRequest } from 'next/server';
import { jsonError, proxyGatewayJson, resolveRequestId } from '@/lib/server/gateway';
import { isValidVerificationCode } from '@/lib/server/params';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  const { code } = await context.params;
  if (!isValidVerificationCode(code)) {
    return jsonError(400, 'VALIDATION_ERROR', 'Invalid certificate verification code.', resolveRequestId(request));
  }
  return proxyGatewayJson(request, `/api/v1/certificates/verify/${encodeURIComponent(code)}`, {
    method: 'GET',
    auth: 'none',
  });
}
