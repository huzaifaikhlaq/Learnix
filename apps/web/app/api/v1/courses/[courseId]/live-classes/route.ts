import { NextRequest } from 'next/server';
import { jsonError, proxyGatewayJson, resolveRequestId } from '@/lib/server/gateway';
import { isValidUuid } from '@/lib/server/params';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ courseId: string }> },
) {
  const { courseId } = await context.params;
  if (!isValidUuid(courseId)) {
    return jsonError(400, 'VALIDATION_ERROR', 'Course id must be a UUID.', resolveRequestId(request));
  }
  return proxyGatewayJson(request, `/api/v1/courses/${courseId}/live-classes`, {
    method: 'GET',
    auth: 'required',
  });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ courseId: string }> },
) {
  const { courseId } = await context.params;
  if (!isValidUuid(courseId)) {
    return jsonError(400, 'VALIDATION_ERROR', 'Course id must be a UUID.', resolveRequestId(request));
  }
  return proxyGatewayJson(request, `/api/v1/courses/${courseId}/live-classes`, {
    method: 'POST',
    auth: 'required',
  });
}
