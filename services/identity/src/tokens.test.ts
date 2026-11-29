import { generateKeyPairSync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { HttpError } from '@learnix/service-kit';
import type { IdentityConfig } from './config.js';
import {
  loadIdentityKeys,
  signIdentityToken,
  verifyIdentityToken,
  verifySignedTokenForLogout,
} from './tokens.js';

const pair = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

const config: IdentityConfig = {
  nodeEnv: 'test',
  port: 8000,
  databaseUrl: 'postgresql://test:test@localhost:5432/learnix_identity',
  redisUrl: 'redis://localhost:6379',
  jwtPrivateKey: pair.privateKey,
  jwtPublicKey: pair.publicKey,
  jwtIssuer: 'learnix-identity',
  jwtAccessAudience: 'learnix-api',
  jwtRefreshAudience: 'learnix-identity-refresh',
  accessTtlSeconds: 900,
  refreshTtlSeconds: 604800,
  bffServiceKey: 'b'.repeat(32),
  serviceKeys: {
    core: 'c'.repeat(32),
    media: 'm'.repeat(32),
    billing: 'l'.repeat(32),
  },
  appOrigin: 'http://localhost:3000',
};

const userId = 'a2222222-2222-4222-8222-222222222222';
const sessionId = 'b2222222-2222-4222-8222-222222222222';

describe('Identity JWT validation', () => {
  it('signs and validates RS256 access claims', async () => {
    const keys = await loadIdentityKeys(config);
    const expiresAt = new Date(Date.now() + 60_000);
    const { token } = await signIdentityToken(
      'access',
      userId,
      sessionId,
      'STUDENT',
      expiresAt,
      config,
      keys,
    );

    await expect(verifyIdentityToken('access', token, config, keys)).resolves.toMatchObject({
      sub: userId,
      sid: sessionId,
      token_use: 'access',
      role: 'STUDENT',
    });
  });

  it('rejects a refresh JWT when an access JWT is required', async () => {
    const keys = await loadIdentityKeys(config);
    const { token } = await signIdentityToken(
      'refresh',
      userId,
      sessionId,
      'STUDENT',
      new Date(Date.now() + 60_000),
      config,
      keys,
    );

    await expect(verifyIdentityToken('access', token, config, keys)).rejects.toMatchObject({
      code: 'INVALID_ACCESS_TOKEN',
      status: 401,
    } satisfies Partial<HttpError>);
  });

  it('rejects a token with a wrong audience', async () => {
    const keys = await loadIdentityKeys(config);
    const { token } = await signIdentityToken(
      'access',
      userId,
      sessionId,
      'STUDENT',
      new Date(Date.now() + 60_000),
      config,
      keys,
    );
    const wrongAudience = { ...config, jwtAccessAudience: 'another-service' };

    await expect(verifyIdentityToken('access', token, wrongAudience, keys)).rejects.toMatchObject({
      code: 'INVALID_ACCESS_TOKEN',
      status: 401,
    } satisfies Partial<HttpError>);
  });

  it('accepts a correctly signed expired token only for logout lookup', async () => {
    const keys = await loadIdentityKeys(config);
    const expiredAt = new Date(Date.now() - 60_000);
    const { token } = await signIdentityToken(
      'access',
      userId,
      sessionId,
      'STUDENT',
      expiredAt,
      config,
      keys,
    );

    await expect(verifyIdentityToken('access', token, config, keys)).rejects.toMatchObject({
      code: 'ACCESS_TOKEN_EXPIRED',
      status: 401,
    } satisfies Partial<HttpError>);
    await expect(verifySignedTokenForLogout(token, config, keys)).resolves.toMatchObject({
      sub: userId,
      sid: sessionId,
    });
  });
});
