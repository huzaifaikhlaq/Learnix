import { NextRequest } from 'next/server';
import { jsonError, proxyGatewayJson, resolveRequestId } from '@/lib/server/gateway';
import { isValidUuid } from '@/lib/server/params';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ assetId: string }> },
) {
  const { assetId } = await context.params;
  if (!isValidUuid(assetId)) {
    return jsonError(400, 'VALIDATION_ERROR', 'Asset id must be a UUID.', resolveRequestId(request));
  }
  return proxyGatewayJson(request, `/api/v1/media/assets/${assetId}/playback`, {
    method: 'GET',
    auth: 'required',
  });
}
