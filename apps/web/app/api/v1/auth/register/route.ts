import { NextRequest } from 'next/server';
import { proxyGatewayJson } from '@/lib/server/gateway';

export async function POST(request: NextRequest) {
  return proxyGatewayJson(request, '/api/v1/auth/register', {
    method: 'POST',
    auth: 'none',
  });
}
