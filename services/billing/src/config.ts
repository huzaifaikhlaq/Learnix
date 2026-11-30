import { z } from 'zod';
import type { ServiceAuthConfig } from '@learnix/service-kit';

const ConfigSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8003),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  IDENTITY_API_URL: z.string().url(),
  CORE_API_URL: z.string().url(),
  APP_URL: z.string().url().default('http://localhost:3000'),
  BFF_SERVICE_KEY: z.string().min(32),
  CORE_SERVICE_KEY: z.string().min(32),
  MEDIA_SERVICE_KEY: z.string().min(32),
  BILLING_SERVICE_KEY: z.string().min(32),
  STRIPE_SECRET_KEY: z.preprocess((value) => value === '' ? undefined : value, z.string().regex(/^sk_test_/, 'Stripe secret key must be a test-mode key.').optional()),
  STRIPE_WEBHOOK_SECRET: z.preprocess((value) => value === '' ? undefined : value, z.string().regex(/^whsec_/, 'Stripe webhook secret is invalid.').optional()),
  INSTRUCTOR_SHARE_PERCENT: z.coerce.number().int().min(0).max(100).default(80),
});

export type BillingConfig = {
  port: number;
  databaseUrl: string;
  redisUrl: string;
  coreApiUrl: string;
  appOrigin: string;
  instructorSharePercent: number;
  auth: ServiceAuthConfig;
  stripeSecretKey?: string;
  stripeWebhookSecret?: string;
};

export function loadBillingConfig(env: NodeJS.ProcessEnv = process.env): BillingConfig {
  const parsed = ConfigSchema.parse(env);
  return {
    port: parsed.PORT,
    databaseUrl: parsed.DATABASE_URL,
    redisUrl: parsed.REDIS_URL,
    coreApiUrl: parsed.CORE_API_URL,
    appOrigin: new URL(parsed.APP_URL).origin,
    instructorSharePercent: parsed.INSTRUCTOR_SHARE_PERCENT,
    auth: {
      serviceId: 'billing',
      bffServiceKey: parsed.BFF_SERVICE_KEY,
      serviceKey: parsed.BILLING_SERVICE_KEY,
      serviceKeys: {
        core: parsed.CORE_SERVICE_KEY,
        media: parsed.MEDIA_SERVICE_KEY,
        billing: parsed.BILLING_SERVICE_KEY,
      },
      identityApiUrl: parsed.IDENTITY_API_URL,
      appOrigin: new URL(parsed.APP_URL).origin,
    },
    ...(parsed.STRIPE_SECRET_KEY ? { stripeSecretKey: parsed.STRIPE_SECRET_KEY } : {}),
    ...(parsed.STRIPE_WEBHOOK_SECRET ? { stripeWebhookSecret: parsed.STRIPE_WEBHOOK_SECRET } : {}),
  };
}
