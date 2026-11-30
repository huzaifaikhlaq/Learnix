import { z } from 'zod';
import type { ServiceAuthConfig } from '@learnix/service-kit';

const optionalUrl = z.preprocess((value) => value === '' ? undefined : value, z.string().url().optional());
const ConfigSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8002),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  IDENTITY_API_URL: z.string().url(),
  CORE_API_URL: z.string().url(),
  APP_URL: z.string().url().default('http://localhost:3000'),
  MEDIA_PUBLIC_URL: z.string().url(),
  MEDIA_STORAGE: z.enum(['local', 's3']).default('local'),
  LOCAL_MEDIA_DIR: z.string().min(1).default('/var/lib/learnix/media'),
  LOCAL_SIGNING_SECRET: z.string().min(32),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().max(104_857_600).default(104_857_600),
  BFF_SERVICE_KEY: z.string().min(32),
  CORE_SERVICE_KEY: z.string().min(32),
  MEDIA_SERVICE_KEY: z.string().min(32),
  BILLING_SERVICE_KEY: z.string().min(32),
  CLOUDFRONT_URL: optionalUrl,
  S3_BUCKET: z.preprocess((value) => value === '' ? undefined : value, z.string().min(1).optional()),
  AWS_REGION: z.preprocess((value) => value === '' ? undefined : value, z.string().min(1).optional()),
}).refine((value) => value.MEDIA_STORAGE !== 's3' || Boolean(value.S3_BUCKET && value.AWS_REGION && value.CLOUDFRONT_URL), {
  message: 'S3 mode requires a bucket, region, and CloudFront URL.',
});

export type MediaConfig = {
  port: number;
  databaseUrl: string;
  redisUrl: string;
  coreApiUrl: string;
  mediaPublicUrl: string;
  storageMode: 'local' | 's3';
  localMediaDir: string;
  localSigningSecret: string;
  maxUploadBytes: number;
  auth: ServiceAuthConfig;
};

export function loadMediaConfig(env: NodeJS.ProcessEnv = process.env): MediaConfig {
  const parsed = ConfigSchema.parse(env);
  return {
    port: parsed.PORT,
    databaseUrl: parsed.DATABASE_URL,
    redisUrl: parsed.REDIS_URL,
    coreApiUrl: parsed.CORE_API_URL,
    mediaPublicUrl: parsed.MEDIA_PUBLIC_URL.replace(/\/$/, ''),
    storageMode: parsed.MEDIA_STORAGE,
    localMediaDir: parsed.LOCAL_MEDIA_DIR,
    localSigningSecret: parsed.LOCAL_SIGNING_SECRET,
    maxUploadBytes: parsed.MAX_UPLOAD_BYTES,
    auth: {
      serviceId: 'media',
      bffServiceKey: parsed.BFF_SERVICE_KEY,
      serviceKey: parsed.MEDIA_SERVICE_KEY,
      serviceKeys: {
        core: parsed.CORE_SERVICE_KEY,
        media: parsed.MEDIA_SERVICE_KEY,
        billing: parsed.BILLING_SERVICE_KEY,
      },
      identityApiUrl: parsed.IDENTITY_API_URL,
      appOrigin: new URL(parsed.APP_URL).origin,
    },
  };
}
