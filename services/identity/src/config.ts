import { z } from 'zod';

const ConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(8000),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  JWT_PRIVATE_KEY: z.string().min(1),
  JWT_PUBLIC_KEY: z.string().min(1),
  JWT_ISSUER: z.string().min(1).default('learnix-identity'),
  JWT_ACCESS_AUDIENCE: z.string().min(1).default('learnix-api'),
  JWT_REFRESH_AUDIENCE: z.string().min(1).default('learnix-identity-refresh'),
  ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  REFRESH_TTL_SECONDS: z.coerce.number().int().positive().default(604800),
  BFF_SERVICE_KEY: z.string().min(32),
  CORE_SERVICE_KEY: z.string().min(32),
  MEDIA_SERVICE_KEY: z.string().min(32),
  BILLING_SERVICE_KEY: z.string().min(32),
  APP_URL: z.string().url().default('http://localhost:3000'),
});

export type IdentityConfig = {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  databaseUrl: string;
  redisUrl: string;
  jwtPrivateKey: string;
  jwtPublicKey: string;
  jwtIssuer: string;
  jwtAccessAudience: string;
  jwtRefreshAudience: string;
  accessTtlSeconds: number;
  refreshTtlSeconds: number;
  bffServiceKey: string;
  serviceKeys: Record<'core' | 'media' | 'billing', string>;
  appOrigin: string;
};

export function loadIdentityConfig(env: NodeJS.ProcessEnv = process.env): IdentityConfig {
  const parsed = ConfigSchema.parse(env);
  return {
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    databaseUrl: parsed.DATABASE_URL,
    redisUrl: parsed.REDIS_URL,
    jwtPrivateKey: parsed.JWT_PRIVATE_KEY.replace(/\\n/g, '\n'),
    jwtPublicKey: parsed.JWT_PUBLIC_KEY.replace(/\\n/g, '\n'),
    jwtIssuer: parsed.JWT_ISSUER,
    jwtAccessAudience: parsed.JWT_ACCESS_AUDIENCE,
    jwtRefreshAudience: parsed.JWT_REFRESH_AUDIENCE,
    accessTtlSeconds: parsed.ACCESS_TTL_SECONDS,
    refreshTtlSeconds: parsed.REFRESH_TTL_SECONDS,
    bffServiceKey: parsed.BFF_SERVICE_KEY,
    serviceKeys: {
      core: parsed.CORE_SERVICE_KEY,
      media: parsed.MEDIA_SERVICE_KEY,
      billing: parsed.BILLING_SERVICE_KEY,
    },
    appOrigin: new URL(parsed.APP_URL).origin,
  };
}
