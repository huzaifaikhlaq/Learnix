import { NextRequest } from 'next/server';
import { jsonError, proxyGatewayJson, resolveRequestId } from '@/lib/server/gateway';
import { isValidUuid } from '@/lib/server/params';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ lessonId: string }> },
) {
  const { lessonId } = await context.params;
  if (!isValidUuid(lessonId)) {
    return jsonError(400, 'VALIDATION_ERROR', 'Lesson id must be a UUID.', resolveRequestId(request));
  }
  return proxyGatewayJson(request, `/api/v1/lessons/${lessonId}`, {
    method: 'PATCH',
    auth: 'required',
  });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ lessonId: string }> },
) {
  const { lessonId } = await context.params;
  if (!isValidUuid(lessonId)) {
    return jsonError(400, 'VALIDATION_ERROR', 'Lesson id must be a UUID.', resolveRequestId(request));
  }
  return proxyGatewayJson(request, `/api/v1/lessons/${lessonId}`, {
    method: 'DELETE',
    auth: 'required',
  });
}
