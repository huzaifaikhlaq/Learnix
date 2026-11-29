import { NextRequest } from 'next/server';
import { proxyGatewayJson } from '@/lib/server/gateway';

export async function GET(request: NextRequest) {
  return proxyGatewayJson(request, '/api/v1/instructor/analytics', {
    method: 'GET',
    auth: 'required',
  });
}
