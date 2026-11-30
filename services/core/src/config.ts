import { z } from 'zod';
import type { ServiceAuthConfig } from '@learnix/service-kit';

const ConfigSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8001),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  IDENTITY_API_URL: z.string().url(),
  MEDIA_API_URL: z.string().url(),
  APP_URL: z.string().url().default('http://localhost:3000'),
  BFF_SERVICE_KEY: z.string().min(32),
  CORE_SERVICE_KEY: z.string().min(32),
  MEDIA_SERVICE_KEY: z.string().min(32),
  BILLING_SERVICE_KEY: z.string().min(32),
  LIVEKIT_URL: z.preprocess((value) => value === '' ? undefined : value, z.string().url().optional()),
  LIVEKIT_API_KEY: z.preprocess((value) => value === '' ? undefined : value, z.string().min(1).optional()),
  LIVEKIT_API_SECRET: z.preprocess((value) => value === '' ? undefined : value, z.string().min(1).optional()),
}).refine((value) => {
  const configured = [value.LIVEKIT_URL, value.LIVEKIT_API_KEY, value.LIVEKIT_API_SECRET].filter(Boolean).length;
  return configured === 0 || configured === 3;
}, { message: 'Configure all LiveKit credentials together or leave them unset.' });

export type CoreConfig = {
  port: number;
  databaseUrl: string;
  redisUrl: string;
  mediaApiUrl: string;
  auth: ServiceAuthConfig;
  livekit?: { serverUrl: string; apiKey: string; apiSecret: string };
};

export function loadCoreConfig(env: NodeJS.ProcessEnv = process.env): CoreConfig {
  const parsed = ConfigSchema.parse(env);
  return {
    port: parsed.PORT,
    databaseUrl: parsed.DATABASE_URL,
    redisUrl: parsed.REDIS_URL,
    mediaApiUrl: parsed.MEDIA_API_URL,
    auth: {
      serviceId: 'core',
      bffServiceKey: parsed.BFF_SERVICE_KEY,
      serviceKey: parsed.CORE_SERVICE_KEY,
      serviceKeys: {
        core: parsed.CORE_SERVICE_KEY,
        media: parsed.MEDIA_SERVICE_KEY,
        billing: parsed.BILLING_SERVICE_KEY,
      },
      identityApiUrl: parsed.IDENTITY_API_URL,
      appOrigin: new URL(parsed.APP_URL).origin,
    },
    ...(parsed.LIVEKIT_URL && parsed.LIVEKIT_API_KEY && parsed.LIVEKIT_API_SECRET
      ? { livekit: { serverUrl: parsed.LIVEKIT_URL, apiKey: parsed.LIVEKIT_API_KEY, apiSecret: parsed.LIVEKIT_API_SECRET } }
      : {}),
  };
}
