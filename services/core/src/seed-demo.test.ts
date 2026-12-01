import { describe, expect, it, vi } from 'vitest';
import {
  DEMO_CERTIFICATES,
  DEMO_COURSES,
  DEMO_ENROLLMENTS,
  DEMO_LESSON_PROGRESS,
  DEMO_LIVE_CLASSES,
  DEMO_QUIZ_ATTEMPTS,
} from '@learnix/demo-fixtures';
import type { PrismaClient } from '../generated/client/index.js';
import { runCoreDemoSeed } from './seed-demo.js';

const devEnv: NodeJS.ProcessEnv = {
  NODE_ENV: 'development',
  DEMO_SEED_ENABLED: 'true',
  DATABASE_URL: 'postgresql://core_user:secret@localhost:5432/learnix_core?schema=public',
};

describe('core demo seeder', () => {
  it('performs zero database writes during --dry-run across both phases', async () => {
    const transaction = vi.fn();
    const prisma = {
      course: { findMany: vi.fn().mockResolvedValue([]) },
      section: { findMany: vi.fn().mockResolvedValue([]) },
      lesson: { findMany: vi.fn().mockResolvedValue([]) },
      quiz: { findMany: vi.fn().mockResolvedValue([]) },
      liveClass: { findMany: vi.fn().mockResolvedValue([]) },
      enrollment: { findMany: vi.fn().mockResolvedValue([]) },
      lessonProgress: { findMany: vi.fn().mockResolvedValue([]) },
      quizAttempt: { findMany: vi.fn().mockResolvedValue([]) },
      certificate: { findMany: vi.fn().mockResolvedValue([]) },
      $transaction: transaction,
    } as unknown as PrismaClient;

    await runCoreDemoSeed(prisma, { dryRun: true, verify: false, phase: 'all' }, devEnv);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('creates no duplicates on repeated execution', async () => {
    const createCourse = vi.fn();
    const createEnrollment = vi.fn();
    const createCertificate = vi.fn();
    const prisma = {
      course: { findMany: vi.fn().mockResolvedValue(DEMO_COURSES.map((c) => ({ id: c.id }))), create: createCourse },
      section: { findMany: vi.fn().mockResolvedValue(DEMO_COURSES.flatMap((c) => c.sections.map((s) => ({ id: s.id })))) },
      lesson: {
        findMany: vi.fn().mockResolvedValue(
          DEMO_COURSES.flatMap((c) =>
            c.sections.flatMap((s) => s.lessons.map((l) => ({ id: l.id, mediaAssetId: l.mediaAssetId }))),
          ),
        ),
      },
      quiz: { findMany: vi.fn().mockResolvedValue(DEMO_COURSES.map((c) => ({ id: c.quiz.id }))) },
      liveClass: { findMany: vi.fn().mockResolvedValue(DEMO_LIVE_CLASSES.map((lc) => ({ id: lc.id }))) },
      enrollment: {
        findMany: vi.fn().mockResolvedValue(DEMO_ENROLLMENTS.map((e) => ({ id: e.id }))),
        create: createEnrollment,
      },
      lessonProgress: { findMany: vi.fn().mockResolvedValue(DEMO_LESSON_PROGRESS.map((p) => ({ id: p.id }))) },
      quizAttempt: { findMany: vi.fn().mockResolvedValue(DEMO_QUIZ_ATTEMPTS.map((a) => ({ id: a.id }))) },
      certificate: {
        findMany: vi.fn().mockResolvedValue(DEMO_CERTIFICATES.map((c) => ({ id: c.id }))),
        create: createCertificate,
      },
      $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          course: { create: createCourse },
          section: { create: vi.fn() },
          lesson: { create: vi.fn(), updateMany: vi.fn() },
          quiz: { create: vi.fn() },
          liveClass: { create: vi.fn() },
          enrollment: { create: createEnrollment, findUnique: vi.fn() },
          lessonProgress: { create: vi.fn(), findUnique: vi.fn() },
          quizAttempt: { create: vi.fn(), findUnique: vi.fn() },
          certificate: { create: createCertificate, findUnique: vi.fn() },
        }),
      ),
    } as unknown as PrismaClient;

    await runCoreDemoSeed(prisma, { dryRun: false, verify: false, phase: 'all' }, devEnv);
    expect(createCourse).not.toHaveBeenCalled();
    expect(createEnrollment).not.toHaveBeenCalled();
    expect(createCertificate).not.toHaveBeenCalled();
  });

  it('rejects remote database hosts', async () => {
    await expect(
      runCoreDemoSeed(
        {} as PrismaClient,
        { dryRun: false, verify: false, phase: 'all' },
        { ...devEnv, DATABASE_URL: 'postgresql://core:pw@prod-db.internal:5432/learnix_core' },
      ),
    ).rejects.toThrow(/remote core database host/);
  });
});
