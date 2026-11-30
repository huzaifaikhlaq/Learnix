import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { PrismaClient } from '../generated/client/index.js';
import Stripe from 'stripe';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ServiceAuthConfig } from '@learnix/service-kit';
import { createBillingApp } from './app.js';
import type { BillingConfig } from './config.js';

const bffKey = 'b'.repeat(32);
const billingKey = 'l'.repeat(32);
const webhookSecret = `whsec_${'w'.repeat(32)}`;

describe('Billing webhook and caller security', () => {
  let baseUrl: string;
  let server: ReturnType<ReturnType<typeof createBillingApp>['listen']>;
  const webhookFind = vi.fn();
  const fetcher: typeof fetch = async () => new Response('not found', { status: 404 });
  const auth: ServiceAuthConfig = {
    serviceId: 'billing',
    bffServiceKey: bffKey,
    serviceKey: billingKey,
    serviceKeys: { core: 'c'.repeat(32), media: 'm'.repeat(32), billing: billingKey },
    identityApiUrl: 'http://identity.test',
    appOrigin: 'http://localhost:3000',
    fetcher,
  };
  const config: BillingConfig = {
    port: 8003,
    databaseUrl: 'postgresql://test:test@localhost:5432/learnix_billing',
    redisUrl: 'redis://localhost:6379',
    coreApiUrl: 'http://core.test',
    appOrigin: 'http://localhost:3000',
    instructorSharePercent: 80,
    auth,
    stripeSecretKey: 'sk_test_unit',
    stripeWebhookSecret: webhookSecret,
  };

  beforeAll(async () => {
    const prisma = {
      webhookEvent: { findUnique: webhookFind },
      $queryRaw: vi.fn(),
    } as unknown as PrismaClient;
    const app = createBillingApp({
      prisma,
      config,
      stripe: new Stripe('sk_test_unit'),
      fetcher,
    });
    server = app.listen(0);
    await once(server, 'listening');
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    server.close();
    await once(server, 'close');
  });

  it('rejects an invalid Stripe signature before reading or writing payment records', async () => {
    const response = await fetch(`${baseUrl}/webhooks/stripe`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'stripe-signature': 't=1,v1=invalid' },
      body: JSON.stringify({ id: 'evt_invalid', type: 'checkout.session.completed', data: { object: {} } }),
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'INVALID_WEBHOOK_SIGNATURE' } });
    expect(webhookFind).not.toHaveBeenCalled();
  });

  it('requires trusted BFF credentials for student order history', async () => {
    const response = await fetch(`${baseUrl}/api/v1/billing/orders`);
    expect(response.status).toBe(401);
  });
});
