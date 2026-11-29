import { NextRequest } from 'next/server';
import { jsonError, proxyGatewayJson, resolveRequestId } from '@/lib/server/gateway';
import { isValidUuid } from '@/lib/server/params';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return jsonError(400, 'VALIDATION_ERROR', 'Course id must be a UUID.', resolveRequestId(request));
  }
  return proxyGatewayJson(request, `/api/v1/admin/courses/${id}/unpublish`, {
    method: 'POST',
    auth: 'required',
  });
}
