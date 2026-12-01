import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '../generated/client/index.js';
import { runMediaDemoSeed } from './seed-demo.js';

describe('media demo seeder', () => {
  it('performs zero DB or filesystem writes during --dry-run', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'learnix-media-dry-'));
    try {
      const transaction = vi.fn();
      const prisma = {
        videoAsset: { findMany: vi.fn().mockResolvedValue([]) },
        $transaction: transaction,
      } as unknown as PrismaClient;

      await runMediaDemoSeed(
        prisma,
        { dryRun: true, verify: false, phase: 'all' },
        {
          NODE_ENV: 'development',
          DEMO_SEED_ENABLED: 'true',
          MEDIA_STORAGE: 'local',
          LOCAL_MEDIA_DIR: tempDir,
          DATABASE_URL: 'postgresql://media_user:secret@localhost:5432/learnix_media?schema=public',
        },
      );

      expect(transaction).not.toHaveBeenCalled();
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('rejects non-local storage mode and remote databases', async () => {
    const prisma = {} as PrismaClient;
    await expect(
      runMediaDemoSeed(
        prisma,
        { dryRun: false, verify: false, phase: 'all' },
        {
          NODE_ENV: 'development',
          DEMO_SEED_ENABLED: 'true',
          MEDIA_STORAGE: 's3',
          DATABASE_URL: 'postgresql://media_user:secret@localhost:5432/learnix_media',
        },
      ),
    ).rejects.toThrow(/MEDIA_STORAGE=local/);

    await expect(
      runMediaDemoSeed(
        prisma,
        { dryRun: false, verify: false, phase: 'all' },
        {
          NODE_ENV: 'development',
          DEMO_SEED_ENABLED: 'true',
          MEDIA_STORAGE: 'local',
          DATABASE_URL: 'postgresql://media_user:secret@remote.db:5432/learnix_media',
        },
      ),
    ).rejects.toThrow(/remote media database host/);
  });
});
