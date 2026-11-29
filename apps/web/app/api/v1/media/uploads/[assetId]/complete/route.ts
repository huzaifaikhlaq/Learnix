import { NextRequest } from 'next/server';
import { jsonError, proxyGatewayJson, resolveRequestId } from '@/lib/server/gateway';
import { isValidUuid } from '@/lib/server/params';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ assetId: string }> },
) {
  const { assetId } = await context.params;
  if (!isValidUuid(assetId)) {
    return jsonError(400, 'VALIDATION_ERROR', 'Asset id must be a UUID.', resolveRequestId(request));
  }
  return proxyGatewayJson(request, `/api/v1/media/uploads/${assetId}/complete`, {
    method: 'POST',
    auth: 'required',
  });
}
