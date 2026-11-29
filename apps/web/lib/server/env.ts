import 'server-only';

export function getGatewayUrl(): string {
  const configured = process.env.GATEWAY_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (process.env.NODE_ENV !== 'production') {
    return 'http://localhost:8080';
  }
  throw new Error('GATEWAY_URL environment variable is required in production.');
}

export function getAppUrl(): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (process.env.NODE_ENV !== 'production') {
    return 'http://localhost:3000';
  }
  throw new Error('APP_URL environment variable is required in production.');
}

export function getAppOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function getBffServiceKey(): string {
  const key = process.env.BFF_SERVICE_KEY?.trim();
  if (!key) {
    throw new Error('BFF_SERVICE_KEY environment variable is required.');
  }
  return key;
}

export function isSecureCookieEnv(): boolean {
  return process.env.NODE_ENV === 'production' || getAppUrl().startsWith('https://');
}
