import 'server-only';
import type { NextResponse } from 'next/server';
import type { TokenEnvelope } from '@/types/api';
import { isSecureCookieEnv } from './env';

export const ACCESS_COOKIE_NAME = 'learnix_access';
export const REFRESH_COOKIE_NAME = 'learnix_refresh';

function remainingSeconds(isoTimestamp: string, fallbackSeconds: number): number {
  const parsed = Date.parse(isoTimestamp);
  if (Number.isNaN(parsed)) return fallbackSeconds;
  return Math.max(1, Math.floor((parsed - Date.now()) / 1000));
}

export function setAuthCookies(response: NextResponse, envelope: TokenEnvelope): void {
  const secure = isSecureCookieEnv();
  response.cookies.set(ACCESS_COOKIE_NAME, envelope.accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: remainingSeconds(envelope.accessExpiresAt, 900),
  });
  response.cookies.set(REFRESH_COOKIE_NAME, envelope.refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/api/v1/auth',
    maxAge: remainingSeconds(envelope.refreshExpiresAt, 604800),
  });
}

export function clearAuthCookies(response: NextResponse): void {
  const secure = isSecureCookieEnv();
  response.cookies.set(ACCESS_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: 0,
  });
  response.cookies.set(REFRESH_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/api/v1/auth',
    maxAge: 0,
  });
}
