import { NextRequest } from 'next/server';
import { jsonError, proxyGatewayJson, resolveRequestId } from '@/lib/server/gateway';
import { isValidUuid } from '@/lib/server/params';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ classId: string }> },
) {
  const { classId } = await context.params;
  if (!isValidUuid(classId)) {
    return jsonError(400, 'VALIDATION_ERROR', 'Class id must be a UUID.', resolveRequestId(request));
  }
  return proxyGatewayJson(request, `/api/v1/live-classes/${classId}/token`, {
    method: 'POST',
    auth: 'required',
  });
}
