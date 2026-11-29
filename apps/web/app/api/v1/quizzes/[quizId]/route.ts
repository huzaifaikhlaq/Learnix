import { NextRequest } from 'next/server';
import { jsonError, proxyGatewayJson, resolveRequestId } from '@/lib/server/gateway';
import { isValidUuid } from '@/lib/server/params';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ quizId: string }> },
) {
  const { quizId } = await context.params;
  if (!isValidUuid(quizId)) {
    return jsonError(400, 'VALIDATION_ERROR', 'Quiz id must be a UUID.', resolveRequestId(request));
  }
  return proxyGatewayJson(request, `/api/v1/quizzes/${quizId}`, {
    method: 'GET',
    auth: 'required',
  });
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ quizId: string }> },
) {
  const { quizId } = await context.params;
  if (!isValidUuid(quizId)) {
    return jsonError(400, 'VALIDATION_ERROR', 'Quiz id must be a UUID.', resolveRequestId(request));
  }
  return proxyGatewayJson(request, `/api/v1/quizzes/${quizId}`, {
    method: 'PUT',
    auth: 'required',
  });
}
