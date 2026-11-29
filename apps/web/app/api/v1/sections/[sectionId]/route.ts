import { NextRequest } from 'next/server';
import { jsonError, proxyGatewayJson, resolveRequestId } from '@/lib/server/gateway';
import { isValidUuid } from '@/lib/server/params';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ sectionId: string }> },
) {
  const { sectionId } = await context.params;
  if (!isValidUuid(sectionId)) {
    return jsonError(400, 'VALIDATION_ERROR', 'Section id must be a UUID.', resolveRequestId(request));
  }
  return proxyGatewayJson(request, `/api/v1/sections/${sectionId}`, {
    method: 'PATCH',
    auth: 'required',
  });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ sectionId: string }> },
) {
  const { sectionId } = await context.params;
  if (!isValidUuid(sectionId)) {
    return jsonError(400, 'VALIDATION_ERROR', 'Section id must be a UUID.', resolveRequestId(request));
  }
  return proxyGatewayJson(request, `/api/v1/sections/${sectionId}`, {
    method: 'DELETE',
    auth: 'required',
  });
}
