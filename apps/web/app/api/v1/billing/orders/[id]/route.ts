import { NextRequest } from 'next/server';
import { jsonError, proxyGatewayJson, resolveRequestId } from '@/lib/server/gateway';
import { isValidUuid } from '@/lib/server/params';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return jsonError(400, 'VALIDATION_ERROR', 'Order id must be a UUID.', resolveRequestId(request));
  }
  return proxyGatewayJson(request, `/api/v1/billing/orders/${id}`, {
    method: 'GET',
    auth: 'required',
  });
}
