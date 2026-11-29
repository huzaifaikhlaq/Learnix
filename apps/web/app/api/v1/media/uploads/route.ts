import { NextRequest } from 'next/server';
import { proxyGatewayJson } from '@/lib/server/gateway';

export async function POST(request: NextRequest) {
  return proxyGatewayJson(request, '/api/v1/media/uploads', {
    method: 'POST',
    auth: 'required',
  });
}
