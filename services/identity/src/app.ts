import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import argon2 from 'argon2';
import express, {
  type Express,
  type Request,
  type RequestHandler,
} from 'express';
import {
  AdminUserPatchSchema,
  InternalIntrospectInputSchema,
  InternalResolveUsersInputSchema,
  LoginInputSchema,
  LogoutInputSchema,
  PaginationQuerySchema,
  RefreshInputSchema,
  RegisterInputSchema,
  TokenEnvelopeSchema,
  UuidSchema,
  UserSchema,
  type User,
} from '@learnix/contracts';
import {
  addFinalErrorHandlers,
  addHealthRoutes,
  asyncRoute,
  createApiApp,
  HttpError,
  sendData,
} from '@learnix/service-kit';
import { Prisma, PrismaClient } from '../generated/client/index.js';
import type { IdentityConfig } from './config.js';
import {
  signIdentityToken,
  verifyIdentityToken,
  verifySignedTokenForLogout,
  type IdentityClaims,
  type IdentityKeyPair,
} from './tokens.js';

interface RateLimitStore {
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<unknown>;
}

interface IdentityRedis extends RateLimitStore {
  isOpen: boolean;
  ping(): Promise<string>;
}

type ServiceId = 'core' | 'media' | 'billing';

type IdentityDependencies = {
  prisma: PrismaClient;
  redis: IdentityRedis;
  config: IdentityConfig;
  keys: IdentityKeyPair;
};

type UserRecord = {
  id: string;
  email: string;
  name: string;
  role: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN';
  active: boolean;
};

type RequestIdentity = {
  user: User;
  sessionId: string;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      identity?: RequestIdentity;
    }
  }
}

const isServiceId = (value: string | undefined): value is ServiceId =>
  value === 'core' || value === 'media' || value === 'billing';

function publicUser(user: UserRecord): User {
  return UserSchema.parse({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    active: user.active,
  });
}

function constantTimeEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function callerId(req: Request): string | undefined {
  const value = req.header('x-service-id');
  return value && value.length <= 32 ? value : undefined;
}

function requireBff(config: IdentityConfig): RequestHandler {
  return (req, _res, next) => {
    const id = callerId(req);
    const key = req.header('x-service-key');
    if (id !== 'bff' || !key || !constantTimeEqual(key, config.bffServiceKey)) {
      next(new HttpError(401, 'SERVICE_AUTH_REQUIRED', 'Trusted service credentials are required.'));
      return;
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const origin = req.header('origin');
      if (origin && origin !== config.appOrigin) {
        next(new HttpError(403, 'ORIGIN_NOT_ALLOWED', 'Request origin is not allowed.'));
        return;
      }
    }
    next();
  };
}

function requireInternalService(config: IdentityConfig): RequestHandler {
  return (req, _res, next) => {
    const id = callerId(req);
    const key = req.header('x-service-key');
    if (
      !isServiceId(id) ||
      !key ||
      !constantTimeEqual(key, config.serviceKeys[id])
    ) {
      next(new HttpError(401, 'SERVICE_AUTH_REQUIRED', 'Trusted service credentials are required.'));
      return;
    }
    next();
  };
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function hashRateKey(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

async function enforceRateLimit(
  redis: RateLimitStore,
  key: string,
  max: number,
  windowSeconds: number,
): Promise<void> {
  let count: number;
  try {
    count = await redis.incr(key);
    if (count === 1) await redis.expire(key, windowSeconds);
  } catch {
    throw new HttpError(503, 'RATE_LIMIT_UNAVAILABLE', 'Authentication is temporarily unavailable.');
  }
  if (count > max) {
    throw new HttpError(429, 'RATE_LIMITED', 'Too many authentication attempts.');
  }
}

function requestIp(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? 'unknown';
}

function tokenEnvelope(
  user: UserRecord,
  accessToken: string,
  refreshToken: string,
  now: Date,
  absoluteExpiry: Date,
  config: IdentityConfig,
) {
  const accessExpiry = new Date(
    Math.min(now.getTime() + config.accessTtlSeconds * 1000, absoluteExpiry.getTime()),
  );
  return TokenEnvelopeSchema.parse({
    user: publicUser(user),
    accessToken,
    refreshToken,
    accessExpiresAt: accessExpiry.toISOString(),
    refreshExpiresAt: absoluteExpiry.toISOString(),
  });
}

async function signSessionTokens(
  user: UserRecord,
  sessionId: string,
  absoluteExpiry: Date,
  now: Date,
  deps: IdentityDependencies,
  refreshTokenId = randomUUID(),
) {
  const accessExpiry = new Date(
    Math.min(now.getTime() + deps.config.accessTtlSeconds * 1000, absoluteExpiry.getTime()),
  );
  const [access, refresh] = await Promise.all([
    signIdentityToken(
      'access',
      user.id,
      sessionId,
      user.role,
      accessExpiry,
      deps.config,
      deps.keys,
    ),
    signIdentityToken(
      'refresh',
      user.id,
      sessionId,
      user.role,
      absoluteExpiry,
      deps.config,
      deps.keys,
      refreshTokenId,
    ),
  ]);
  return { access, refresh, accessExpiry };
}

async function issueNewSession(
  tx: Prisma.TransactionClient,
  user: UserRecord,
  deps: IdentityDependencies,
): Promise<ReturnType<typeof tokenEnvelope>> {
  const now = new Date();
  const sessionId = randomUUID();
  const absoluteExpiry = new Date(now.getTime() + deps.config.refreshTtlSeconds * 1000);
  await tx.authSession.create({
    data: { id: sessionId, userId: user.id, expiresAt: absoluteExpiry, createdAt: now },
  });
  const tokens = await signSessionTokens(user, sessionId, absoluteExpiry, now, deps);
  await tx.refreshToken.create({
    data: {
      id: tokens.refresh.tokenId,
      sessionId,
      tokenHash: hashToken(tokens.refresh.token),
      expiresAt: absoluteExpiry,
    },
  });
  return tokenEnvelope(user, tokens.access.token, tokens.refresh.token, now, absoluteExpiry, deps.config);
}

async function findActiveIdentity(
  deps: IdentityDependencies,
  claims: IdentityClaims,
): Promise<{ user: UserRecord; sessionId: string } | null> {
  const session = await deps.prisma.authSession.findUnique({
    where: { id: claims.sid },
    include: { user: true },
  });
  if (
    !session ||
    session.userId !== claims.sub ||
    session.revokedAt ||
    session.expiresAt.getTime() <= Date.now() ||
    !session.user.active
  ) {
    return null;
  }
  return { user: session.user, sessionId: session.id };
}

function requireAccess(deps: IdentityDependencies): RequestHandler {
  return (req, _res, next) => {
    void (async () => {
      const authorization = req.header('authorization');
      const match = authorization?.match(/^Bearer ([^\s]+)$/i);
      if (!match?.[1]) throw new HttpError(401, 'INVALID_ACCESS_TOKEN', 'Access token is required.');
      const claims = await verifyIdentityToken('access', match[1], deps.config, deps.keys);
      const active = await findActiveIdentity(deps, claims);
      if (!active) throw new HttpError(401, 'SESSION_REVOKED', 'Session is no longer active.');
      req.identity = { user: publicUser(active.user), sessionId: active.sessionId };
      next();
    })().catch(next);
  };
}

function requireAdmin(req: Request, _res: express.Response, next: express.NextFunction): void {
  if (req.identity?.user.role !== 'ADMIN') {
    next(new HttpError(403, 'FORBIDDEN', 'Administrator access is required.'));
    return;
  }
  next();
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

export function createIdentityApp(deps: IdentityDependencies): Express {
  const app = createApiApp();
  app.set('trust proxy', 1);
  addHealthRoutes(app, async () => {
    await deps.prisma.$queryRawUnsafe('SELECT 1');
    if (!deps.redis.isOpen) {
      throw new Error('Redis is not connected.');
    }
    await deps.redis.ping();
  });

  const publicRoutes = express.Router();
  publicRoutes.use(requireBff(deps.config));

  publicRoutes.post(
    '/auth/register',
    asyncRoute(async (req, res) => {
      const input = RegisterInputSchema.parse(req.body);
      await enforceRateLimit(
        deps.redis,
        'identity:register:' + hashRateKey(requestIp(req)),
        10,
        3600,
      );
      const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
      try {
        const user = await deps.prisma.user.create({
          data: {
            email: input.email,
            name: input.name,
            passwordHash,
            role: 'STUDENT',
            active: true,
          },
        });
        sendData(res, 201, publicUser(user));
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new HttpError(409, 'EMAIL_UNAVAILABLE', 'Unable to create an account with these details.');
        }
        throw error;
      }
    }),
  );

  let dummyPasswordHashPromise: Promise<string> | undefined;
  publicRoutes.post(
    '/auth/login',
    asyncRoute(async (req, res) => {
      const input = LoginInputSchema.parse(req.body);
      const ip = requestIp(req);
      await enforceRateLimit(deps.redis, 'identity:login:ip:' + hashRateKey(ip), 30, 900);
      await enforceRateLimit(
        deps.redis,
        'identity:login:account:' + hashRateKey(input.email + ':' + ip),
        10,
        900,
      );
      const user = await deps.prisma.user.findUnique({ where: { email: input.email } });
      if (!user) {
        dummyPasswordHashPromise ??= argon2.hash(randomUUID(), { type: argon2.argon2id });
        const dummyHash = await dummyPasswordHashPromise;
        await argon2.verify(dummyHash, input.password);
        throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
      }
      const matches = await argon2.verify(user.passwordHash, input.password);
      if (!matches || !user.active) {
        throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
      }
      const envelope = await deps.prisma.$transaction((tx) => issueNewSession(tx, user, deps));
      sendData(res, 200, envelope);
    }),
  );

  publicRoutes.post(
    '/auth/refresh',
    asyncRoute(async (req, res) => {
      const { refreshToken } = RefreshInputSchema.parse(req.body);
      const claims = await verifyIdentityToken('refresh', refreshToken, deps.config, deps.keys);
      await enforceRateLimit(
        deps.redis,
        'identity:refresh:' + claims.sid,
        30,
        900,
      );
      let rotated: ReturnType<typeof tokenEnvelope> | undefined;
      let reused = false;
      let invalid = false;
      await deps.prisma.$transaction(async (tx) => {
        await tx.$queryRawUnsafe(
          'SELECT id FROM auth_sessions WHERE id = $1::uuid FOR UPDATE',
          claims.sid,
        );
        const session = await tx.authSession.findUnique({
          where: { id: claims.sid },
          include: { user: true },
        });
        const storedToken = await tx.refreshToken.findUnique({ where: { id: claims.jti } });
        if (
          !session ||
          session.userId !== claims.sub ||
          session.revokedAt ||
          session.expiresAt.getTime() <= Date.now() ||
          !session.user.active ||
          !storedToken ||
          storedToken.sessionId !== session.id
        ) {
          invalid = true;
          return;
        }
        if (storedToken.usedAt || storedToken.revokedAt) {
          const now = new Date();
          await tx.authSession.update({
            where: { id: session.id },
            data: { revokedAt: now },
          });
          await tx.refreshToken.updateMany({
            where: { sessionId: session.id, revokedAt: null },
            data: { revokedAt: now },
          });
          reused = true;
          return;
        }
        const actualHash = Buffer.from(hashToken(refreshToken), 'hex');
        const expectedHash = Buffer.from(storedToken.tokenHash, 'hex');
        if (
          actualHash.length !== expectedHash.length ||
          !timingSafeEqual(actualHash, expectedHash)
        ) {
          invalid = true;
          return;
        }
        const now = new Date();
        const newRefreshId = randomUUID();
        const tokens = await signSessionTokens(
          session.user,
          session.id,
          session.expiresAt,
          now,
          deps,
          newRefreshId,
        );
        // Release the one-active-token index, insert the replacement, then set
        // its foreign-key link. The whole sequence remains under the session lock.
        await tx.refreshToken.update({
          where: { id: storedToken.id },
          data: { usedAt: now },
        });
        await tx.refreshToken.create({
          data: {
            id: newRefreshId,
            sessionId: session.id,
            tokenHash: hashToken(tokens.refresh.token),
            expiresAt: session.expiresAt,
          },
        });
        await tx.refreshToken.update({
          where: { id: storedToken.id },
          data: { replacedById: newRefreshId },
        });
        rotated = tokenEnvelope(
          session.user,
          tokens.access.token,
          tokens.refresh.token,
          now,
          session.expiresAt,
          deps.config,
        );
      });
      if (reused) throw new HttpError(401, 'REFRESH_REUSED', 'Refresh token reuse revoked this session.');
      if (!rotated || invalid) {
        throw new HttpError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or the session is inactive.');
      }
      sendData(res, 200, rotated);
    }),
  );

  publicRoutes.get('/auth/me', requireAccess(deps), (req, res) => {
    if (!req.identity) throw new HttpError(401, 'INVALID_ACCESS_TOKEN', 'Access token is required.');
    sendData(res, 200, req.identity.user);
  });

  publicRoutes.post(
    '/auth/logout',
    asyncRoute(async (req, res) => {
      const input = LogoutInputSchema.parse(req.body ?? {});
      const candidates = await Promise.all(
        [input.refreshToken, input.accessToken]
          .filter((token): token is string => token !== undefined)
          .map((token) => verifySignedTokenForLogout(token, deps.config, deps.keys)),
      );
      const valid = candidates.filter((claims): claims is IdentityClaims => claims !== null);
      const first = valid[0];
      const sameSession =
        first !== undefined &&
        valid.every((claims) => claims.sid === first.sid && claims.sub === first.sub);
      if (sameSession && first) {
        const now = new Date();
        await deps.prisma.$transaction([
          deps.prisma.authSession.updateMany({
            where: { id: first.sid, userId: first.sub, revokedAt: null },
            data: { revokedAt: now },
          }),
          deps.prisma.refreshToken.updateMany({
            where: { sessionId: first.sid, revokedAt: null },
            data: { revokedAt: now },
          }),
        ]);
      }
      res.status(204).end();
    }),
  );

  publicRoutes.get(
    '/admin/users',
    requireAccess(deps),
    requireAdmin,
    asyncRoute(async (req, res) => {
      const { page, pageSize } = PaginationQuerySchema.parse(req.query);
      const [items, total] = await Promise.all([
        deps.prisma.user.findMany({
          skip: (page - 1) * pageSize,
          take: pageSize,
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        }),
        deps.prisma.user.count(),
      ]);
      sendData(res, 200, { items: items.map(publicUser), page, pageSize, total });
    }),
  );

  publicRoutes.patch(
    '/admin/users/:id',
    requireAccess(deps),
    requireAdmin,
    asyncRoute(async (req, res) => {
      const routeId = req.params.id;
      const id = Array.isArray(routeId) ? routeId[0] : routeId;
      if (!id || !UuidSchema.safeParse(id).success) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'User id must be a UUID.');
      }
      const userId = id;
      const patch = AdminUserPatchSchema.parse(req.body);
      const updated = await deps.prisma.$transaction(async (tx) => {
        await tx.$queryRawUnsafe(
          "SELECT pg_advisory_xact_lock(hashtext('learnix_identity:admin-guard'))",
        );
        const current = await tx.user.findUnique({ where: { id: userId } });
        if (!current) throw new HttpError(404, 'NOT_FOUND', 'User not found.');
        const resultingRole = patch.role ?? current.role;
        const resultingActive = patch.active ?? current.active;
        const removesActiveAdmin =
          current.role === 'ADMIN' &&
          current.active &&
          (resultingRole !== 'ADMIN' || !resultingActive);
        if (removesActiveAdmin) {
          const activeAdmins = await tx.user.count({ where: { role: 'ADMIN', active: true } });
          if (activeAdmins <= 1) {
            throw new HttpError(409, 'LAST_ADMIN_REQUIRED', 'The last active administrator cannot be removed.');
          }
        }
        const changed =
          (patch.role !== undefined && patch.role !== current.role) ||
          (patch.active !== undefined && patch.active !== current.active);
        const user = await tx.user.update({
          where: { id: userId },
          data: {
            ...(patch.role !== undefined ? { role: patch.role } : {}),
            ...(patch.active !== undefined ? { active: patch.active } : {}),
          },
        });
        if (changed) {
          await tx.authSession.updateMany({
            where: { userId, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
        return user;
      });
      sendData(res, 200, publicUser(updated));
    }),
  );

  publicRoutes.get(
    '/admin/identity-analytics',
    requireAccess(deps),
    requireAdmin,
    asyncRoute(async (_req, res) => {
      const [users, activeInstructors] = await Promise.all([
        deps.prisma.user.count(),
        deps.prisma.user.count({ where: { active: true, role: 'INSTRUCTOR' } }),
      ]);
      sendData(res, 200, { users, activeInstructors });
    }),
  );

  app.use('/api/v1', publicRoutes);

  const internalRoutes = express.Router();
  internalRoutes.use(requireInternalService(deps.config));
  internalRoutes.post(
    '/sessions/introspect',
    asyncRoute(async (req, res) => {
      const { accessToken } = InternalIntrospectInputSchema.parse(req.body);
      let claims: IdentityClaims;
      try {
        claims = await verifyIdentityToken('access', accessToken, deps.config, deps.keys);
      } catch (error) {
        if (error instanceof HttpError && error.code === 'ACCESS_TOKEN_EXPIRED') {
          sendData(res, 200, { active: false, user: null });
          return;
        }
        throw error;
      }
      const active = await findActiveIdentity(deps, claims);
      sendData(res, 200, {
        active: active !== null,
        user: active ? publicUser(active.user) : null,
      });
    }),
  );
  internalRoutes.post(
    '/users/resolve',
    asyncRoute(async (req, res) => {
      const { userIds } = InternalResolveUsersInputSchema.parse(req.body);
      const users = await deps.prisma.user.findMany({
        where: { id: { in: [...new Set(userIds)] } },
        select: { id: true, name: true, active: true },
      });
      sendData(res, 200, {
        items: userIds.flatMap((id) => {
          const user = users.find((candidate) => candidate.id === id);
          return user ? [{ id: user.id, name: user.name, active: user.active }] : [];
        }),
      });
    }),
  );
  app.use('/internal/v1', internalRoutes);

  addFinalErrorHandlers(app);
  return app;
}

