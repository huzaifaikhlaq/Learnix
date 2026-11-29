import { NextRequest } from 'next/server';
import { proxyGatewayJson } from '@/lib/server/gateway';
import { buildPaginationQuery } from '@/lib/server/params';

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q');
  const qs = buildPaginationQuery(request.nextUrl, { q });
  return proxyGatewayJson(request, `/api/v1/courses${qs}`, {
    method: 'GET',
    auth: 'none',
  });
}

export async function POST(request: NextRequest) {
  return proxyGatewayJson(request, '/api/v1/courses', {
    method: 'POST',
    auth: 'required',
  });
}
