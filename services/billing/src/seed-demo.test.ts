import { describe, expect, it, vi } from 'vitest';
import { calculateInstructorEarning, DEMO_ORDERS } from '@learnix/demo-fixtures';
import type { PrismaClient } from '../generated/client/index.js';
import { runBillingDemoSeed } from './seed-demo.js';

const devEnv: NodeJS.ProcessEnv = {
  NODE_ENV: 'development',
  DEMO_SEED_ENABLED: 'true',
  INSTRUCTOR_SHARE_PERCENT: '80',
  DATABASE_URL: 'postgresql://billing_user:secret@localhost:5432/learnix_billing?schema=public',
};

describe('billing demo seeder', () => {
  it('performs zero database writes during --dry-run', async () => {
    const transaction = vi.fn();
    const prisma = {
      order: { findMany: vi.fn().mockResolvedValue([]) },
      payment: { findMany: vi.fn().mockResolvedValue([]) },
      instructorEarning: { findMany: vi.fn().mockResolvedValue([]) },
      fulfillmentTask: { findMany: vi.fn().mockResolvedValue([]) },
      $transaction: transaction,
    } as unknown as PrismaClient;

    const result = await runBillingDemoSeed(
      prisma,
      { dryRun: true, verify: false, phase: 'all' },
      devEnv,
    );

    expect(result).toEqual({
      createdOrders: 0,
      createdPayments: 0,
      createdEarnings: 0,
      createdTasks: 0,
    });
    expect(transaction).not.toHaveBeenCalled();
  });

  it('creates consistent payments, 80% instructor earnings, DONE fulfillment tasks, and skips duplicates on rerun', async () => {
    const orders = new Map<string, Record<string, unknown>>();
    const payments = new Map<string, Record<string, unknown>>();
    const earnings = new Map<string, Record<string, unknown>>();
    const tasks = new Map<string, Record<string, unknown>>();

    const tx = {
      order: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          orders.set(String(data.id), data);
          return data;
        }),
      },
      payment: {
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { orderId: string } }) =>
          [...payments.values()].find((p) => p.orderId === where.orderId) ?? null),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          payments.set(String(data.id), data);
          return data;
        }),
      },
      instructorEarning: {
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { paymentId: string } }) =>
          [...earnings.values()].find((e) => e.paymentId === where.paymentId) ?? null),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          earnings.set(String(data.id), data);
          return data;
        }),
      },
      fulfillmentTask: {
        findUnique: vi.fn().mockImplementation(async ({ where }: { where: { orderId: string } }) =>
          [...tasks.values()].find((t) => t.orderId === where.orderId) ?? null),
        create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
          tasks.set(String(data.id), data);
          return data;
        }),
      },
    };

    const prisma = {
      order: { findMany: vi.fn().mockImplementation(async () => [...orders.values()]) },
      payment: { findMany: vi.fn().mockImplementation(async () => [...payments.values()]) },
      instructorEarning: { findMany: vi.fn().mockImplementation(async () => [...earnings.values()]) },
      fulfillmentTask: { findMany: vi.fn().mockImplementation(async () => [...tasks.values()]) },
      $transaction: vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)),
    } as unknown as PrismaClient;

    const first = await runBillingDemoSeed(
      prisma,
      { dryRun: false, verify: false, phase: 'all' },
      devEnv,
    );
    const paidCount = DEMO_ORDERS.filter((o) => o.status === 'PAID').length;
    expect(first).toEqual({
      createdOrders: DEMO_ORDERS.length,
      createdPayments: paidCount,
      createdEarnings: paidCount,
      createdTasks: paidCount,
    });

    for (const task of tasks.values()) {
      expect(task.status).toBe('DONE');
    }
    for (const earning of earnings.values()) {
      const gross = Number(earning.grossCents);
      const calc = calculateInstructorEarning(gross, 80);
      expect(earning.netCents).toBe(calc.netCents);
      expect(earning.platformFeeCents).toBe(calc.platformFeeCents);
      expect(Number(earning.platformFeeCents) + Number(earning.netCents)).toBe(gross);
    }

    const second = await runBillingDemoSeed(
      prisma,
      { dryRun: false, verify: false, phase: 'all' },
      devEnv,
    );
    expect(second).toEqual({
      createdOrders: 0,
      createdPayments: 0,
      createdEarnings: 0,
      createdTasks: 0,
    });
  });
});
