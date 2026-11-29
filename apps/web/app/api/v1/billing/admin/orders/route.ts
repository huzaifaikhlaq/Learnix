import { NextRequest } from 'next/server';
import { proxyGatewayJson } from '@/lib/server/gateway';
import { buildPaginationQuery } from '@/lib/server/params';

export async function GET(request: NextRequest) {
  const qs = buildPaginationQuery(request.nextUrl);
  return proxyGatewayJson(request, `/api/v1/billing/admin/orders${qs}`, {
    method: 'GET',
    auth: 'required',
  });
}
