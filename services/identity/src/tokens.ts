import { randomUUID } from 'node:crypto';
import {
  compactVerify,
  errors,
  importPKCS8,
  importSPKI,
  jwtVerify,
  SignJWT,
  type JWTPayload,
} from 'jose';
import { RoleSchema } from '@learnix/contracts';
import { z } from 'zod';
import { HttpError } from '@learnix/service-kit';
import type { IdentityConfig } from './config.js';

const ClaimsSchema = z.object({
  sub: z.string().uuid(),
  sid: z.string().uuid(),
  jti: z.string().uuid(),
  iat: z.number().int().nonnegative(),
  exp: z.number().int().positive(),
  token_use: z.enum(['access', 'refresh']),
  role: RoleSchema,
});

export type IdentityClaims = z.infer<typeof ClaimsSchema>;
export type IdentityKeyPair = {
  privateKey: Awaited<ReturnType<typeof importPKCS8>>;
  publicKey: Awaited<ReturnType<typeof importSPKI>>;
};
export type TokenKind = 'access' | 'refresh';

export async function loadIdentityKeys(config: IdentityConfig): Promise<IdentityKeyPair> {
  const [privateKey, publicKey] = await Promise.all([
    importPKCS8(config.jwtPrivateKey, 'RS256'),
    importSPKI(config.jwtPublicKey, 'RS256'),
  ]);
  return { privateKey, publicKey };
}

export async function signIdentityToken(
  kind: TokenKind,
  subject: string,
  sessionId: string,
  role: IdentityClaims['role'],
  expiresAt: Date,
  config: IdentityConfig,
  keys: IdentityKeyPair,
  tokenId = randomUUID(),
): Promise<{ token: string; tokenId: string }> {
  const issuedAt = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({ sid: sessionId, token_use: kind, role })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(config.jwtIssuer)
    .setAudience(kind === 'access' ? config.jwtAccessAudience : config.jwtRefreshAudience)
    .setSubject(subject)
    .setJti(tokenId)
    .setIssuedAt(issuedAt)
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(keys.privateKey);
  return { token, tokenId };
}

export async function verifyIdentityToken(
  kind: TokenKind,
  token: string,
  config: IdentityConfig,
  keys: IdentityKeyPair,
): Promise<IdentityClaims> {
  try {
    const { payload, protectedHeader } = await jwtVerify(token, keys.publicKey, {
      algorithms: ['RS256'],
      issuer: config.jwtIssuer,
      audience: kind === 'access' ? config.jwtAccessAudience : config.jwtRefreshAudience,
    });
    if (protectedHeader.typ !== 'JWT') throw new Error('Invalid token type.');
    const claims = ClaimsSchema.parse(payload);
    if (claims.token_use !== kind) throw new Error('Invalid token use.');
    return claims;
  } catch (error) {
    if (kind === 'access' && error instanceof errors.JWTExpired) {
      throw new HttpError(401, 'ACCESS_TOKEN_EXPIRED', 'Access token has expired.');
    }
    const code = kind === 'access' ? 'INVALID_ACCESS_TOKEN' : 'INVALID_REFRESH_TOKEN';
    throw new HttpError(401, code, 'Token is invalid or expired.');
  }
}

export async function verifySignedTokenForLogout(
  token: string,
  config: IdentityConfig,
  keys: IdentityKeyPair,
): Promise<IdentityClaims | null> {
  try {
    const { payload, protectedHeader } = await compactVerify(token, keys.publicKey, {
      algorithms: ['RS256'],
    });
    if (protectedHeader.typ !== 'JWT') return null;
    const parsed = ClaimsSchema.safeParse(JSON.parse(new TextDecoder().decode(payload)) as JWTPayload);
    if (!parsed.success) return null;
    const claims = parsed.data;
    const expectedAudience =
      claims.token_use === 'access' ? config.jwtAccessAudience : config.jwtRefreshAudience;
    if (claims.token_use !== 'access' && claims.token_use !== 'refresh') return null;
    const decoded = JSON.parse(new TextDecoder().decode(payload)) as JWTPayload;
    const audience = decoded.aud;
    const hasAudience = Array.isArray(audience) ? audience.includes(expectedAudience) : audience === expectedAudience;
    if (decoded.iss !== config.jwtIssuer || !hasAudience) return null;
    return claims;
  } catch {
    return null;
  }
}
