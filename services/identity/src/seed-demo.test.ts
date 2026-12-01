import { describe, expect, it, vi } from 'vitest';
import { DEMO_USERS } from '@learnix/demo-fixtures';
import type { PrismaClient } from '../generated/client/index.js';
import { runIdentityDemoSeed } from './seed-demo.js';

function baseEnv(overrides: Partial<NodeJS.ProcessEnv> = {}): NodeJS.ProcessEnv {
  return {
    NODE_ENV: 'development',
    DEMO_SEED_ENABLED: 'true',
    DEMO_SEED_PASSWORD: 'demo-local-password-1234',
    INITIAL_ADMIN_EMAIL: 'admin@learnix.local',
    INITIAL_ADMIN_NAME: 'Learnix Admin',
    INITIAL_ADMIN_PASSWORD: 'admin-local-password-1234',
    DATABASE_URL: 'postgresql://identity_user:secret@localhost:5432/learnix_identity?schema=public',
    ...overrides,
  };
}

describe('identity demo seeder', () => {
  it('performs zero database writes during --dry-run', async () => {
    const userCreate = vi.fn();
    const userUpdate = vi.fn();
    const transaction = vi.fn();
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue(null),
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        create: userCreate,
        update: userUpdate,
      },
      $transaction: transaction,
    } as unknown as PrismaClient;

    const result = await runIdentityDemoSeed(
      prisma,
      { dryRun: true, verify: false, phase: 'all' },
      baseEnv(),
    );

    expect(result).toEqual({ createdAdmin: 0, createdUsers: 0, skippedExisting: 0 });
    expect(transaction).not.toHaveBeenCalled();
    expect(userCreate).not.toHaveBeenCalled();
    expect(userUpdate).not.toHaveBeenCalled();
  });

  it('skips existing demo users without overwriting passwords, roles, or personal data', async () => {
    const storedUsers = new Map<string, Record<string, unknown>>();
    const userCreate = vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
      storedUsers.set(String(data.id), data);
      return data;
    });
    const userUpdate = vi.fn();
    const userFindUnique = vi.fn().mockImplementation(
      async ({ where }: { where: { id?: string; email?: string } }) => {
        if (where.id) return storedUsers.get(where.id) ?? null;
        if (where.email) {
          return [...storedUsers.values()].find((u) => u.email === where.email) ?? null;
        }
        return null;
      },
    );
    const userFindMany = vi.fn().mockImplementation(async () => [...storedUsers.values()]);

    const prisma = {
      user: {
        findUnique: userFindUnique,
        findMany: userFindMany,
        count: vi.fn().mockResolvedValue(1),
        create: userCreate,
        update: userUpdate,
      },
      $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          user: {
            findUnique: userFindUnique,
            create: userCreate,
            update: userUpdate,
          },
        }),
      ),
    } as unknown as PrismaClient;

    const first = await runIdentityDemoSeed(
      prisma,
      { dryRun: false, verify: false, phase: 'all' },
      baseEnv(),
    );
    expect(first.createdAdmin).toBe(1);
    expect(first.createdUsers).toBe(DEMO_USERS.length);

    const second = await runIdentityDemoSeed(
      prisma,
      { dryRun: false, verify: false, phase: 'all' },
      baseEnv(),
    );
    expect(second.createdAdmin).toBe(0);
    expect(second.createdUsers).toBe(0);
    expect(second.skippedExisting).toBe(DEMO_USERS.length);
    expect(userUpdate).not.toHaveBeenCalled();
  });

  it('rejects production or missing DEMO_SEED_PASSWORD', async () => {
    const prisma = {} as PrismaClient;
    await expect(
      runIdentityDemoSeed(
        prisma,
        { dryRun: false, verify: false, phase: 'all' },
        baseEnv({ NODE_ENV: 'production' }),
      ),
    ).rejects.toThrow(/NODE_ENV=development/);

    await expect(
      runIdentityDemoSeed(
        prisma,
        { dryRun: false, verify: false, phase: 'all' },
        baseEnv({ DEMO_SEED_PASSWORD: 'too-short' }),
      ),
    ).rejects.toThrow(/DEMO_SEED_PASSWORD/);
  });
});
