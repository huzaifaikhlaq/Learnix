import { NextRequest } from 'next/server';
import { jsonError, proxyGatewayBinary, resolveRequestId } from '@/lib/server/gateway';
import { isValidUuid } from '@/lib/server/params';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return jsonError(400, 'VALIDATION_ERROR', 'Certificate id must be a UUID.', resolveRequestId(request));
  }
  return proxyGatewayBinary(request, `/api/v1/certificates/${id}/pdf`, 'application/pdf');
}
