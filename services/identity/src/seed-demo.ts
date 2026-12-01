import 'dotenv/config';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import argon2 from 'argon2';
import {
  assertDemoSeedSafe,
  assertDemoVerifySafe,
  DEMO_ADMIN_ID,
  DEMO_USERS,
  parseSeedCliFlags,
  type SeedCliFlags,
} from '@learnix/demo-fixtures';
import { PrismaClient } from '../generated/client/index.js';

type VerifyResult = {
  service: 'identity';
  activeAdmins: number;
  instructors: number;
  students: number;
  demoSessions: number;
  demoRefreshTokens: number;
  missingDemoUserIds: string[];
};

async function verifyIdentity(prisma: PrismaClient): Promise<VerifyResult> {
  assertDemoVerifySafe('identity');
  const demoIds = DEMO_USERS.map((user) => user.id);
  const [activeAdmins, demoRecords, demoSessions, demoRefreshTokens] = await Promise.all([
    prisma.user.count({ where: { role: 'ADMIN', active: true } }),
    prisma.user.findMany({
      where: { id: { in: demoIds } },
      select: { id: true, email: true, role: true, active: true },
    }),
    prisma.authSession.count({ where: { userId: { in: demoIds } } }),
    prisma.refreshToken.count({ where: { session: { userId: { in: demoIds } } } }),
  ]);

  const byId = new Map(demoRecords.map((record) => [record.id, record]));
  const missingDemoUserIds: string[] = [];
  let instructors = 0;
  let students = 0;

  for (const expected of DEMO_USERS) {
    const actual = byId.get(expected.id);
    if (!actual) {
      missingDemoUserIds.push(expected.id);
      continue;
    }
    if (actual.role !== expected.role || actual.email !== expected.email || !actual.active) {
      throw new Error(`Demo user ${expected.id} failed role/email/active consistency check.`);
    }
    if (actual.role === 'INSTRUCTOR') instructors += 1;
    if (actual.role === 'STUDENT') students += 1;
  }

  return {
    service: 'identity',
    activeAdmins,
    instructors,
    students,
    demoSessions,
    demoRefreshTokens,
    missingDemoUserIds,
  };
}

function resolveAdminConfig(env: NodeJS.ProcessEnv): {
  email: string;
  name: string;
  password: string;
} | null {
  const rawEmail = env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const rawName = env.INITIAL_ADMIN_NAME?.trim();
  const rawPassword = env.INITIAL_ADMIN_PASSWORD;
  const anySet = Boolean(rawEmail || rawName || rawPassword);
  if (!anySet) return null;
  if (!rawEmail || !rawName || !rawPassword || rawPassword.length < 12) {
    throw new Error(
      'When configuring INITIAL_ADMIN_*, set INITIAL_ADMIN_EMAIL, INITIAL_ADMIN_NAME, and a 12+ character INITIAL_ADMIN_PASSWORD.',
    );
  }
  return { email: rawEmail, name: rawName, password: rawPassword };
}

export async function runIdentityDemoSeed(
  prisma: PrismaClient,
  flags: SeedCliFlags,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ createdAdmin: number; createdUsers: number; skippedExisting: number }> {
  if (flags.verify) {
    const report = await verifyIdentity(prisma);
    console.log(JSON.stringify(report));
    return { createdAdmin: 0, createdUsers: 0, skippedExisting: 0 };
  }

  assertDemoSeedSafe('identity', env, { requireDemoPassword: true });
  const demoPassword = env.DEMO_SEED_PASSWORD!;
  const adminConfig = resolveAdminConfig(env);

  // Check admin state first without overwriting any existing credentials
  let needCreateAdmin = false;
  if (adminConfig) {
    const existingAdmin = await prisma.user.findUnique({
      where: { email: adminConfig.email },
      select: { id: true, role: true, active: true },
    });
    if (existingAdmin) {
      if (existingAdmin.role !== 'ADMIN' || !existingAdmin.active) {
        throw new Error(
          'INITIAL_ADMIN_EMAIL belongs to a non-admin or inactive account; no changes made.',
        );
      }
    } else {
      needCreateAdmin = true;
    }
  } else {
    const activeAdmins = await prisma.user.count({
      where: { role: 'ADMIN', active: true },
    });
    if (activeAdmins === 0) {
      throw new Error(
        'No active administrator exists. Set INITIAL_ADMIN_EMAIL, INITIAL_ADMIN_NAME, and INITIAL_ADMIN_PASSWORD (12+ chars) or run pnpm db:seed first.',
      );
    }
  }

  const existingUsers = await prisma.user.findMany({
    where: {
      OR: [
        { id: { in: DEMO_USERS.map((u) => u.id) } },
        { email: { in: DEMO_USERS.map((u) => u.email) } },
      ],
    },
    select: { id: true, email: true },
  });
  const existingById = new Set(existingUsers.map((u) => u.id));
  const existingByEmail = new Map(existingUsers.map((u) => [u.email, u.id]));

  const usersToCreate = DEMO_USERS.filter((user) => {
    if (existingById.has(user.id)) return false;
    const emailOwnerId = existingByEmail.get(user.email);
    if (emailOwnerId && emailOwnerId !== user.id) {
      throw new Error(
        `Email ${user.email} is already assigned to a different user UUID; refusing to overwrite.`,
      );
    }
    return true;
  });

  const skippedCount = DEMO_USERS.length - usersToCreate.length;
  if (flags.dryRun) {
    console.log(
      `[identity][dry-run] adminToCreate=${needCreateAdmin ? 1 : 0}, demoUsersToCreate=${usersToCreate.length}, skippedExisting=${skippedCount}`,
    );
    return { createdAdmin: 0, createdUsers: 0, skippedExisting: skippedCount };
  }

  const adminHash =
    needCreateAdmin && adminConfig
      ? await argon2.hash(adminConfig.password, { type: argon2.argon2id })
      : null;

  const hashedUsers = await Promise.all(
    usersToCreate.map(async (user) => ({
      ...user,
      passwordHash: await argon2.hash(demoPassword, { type: argon2.argon2id }),
    })),
  );

  const created = await prisma.$transaction(async (tx) => {
    let createdAdmin = 0;
    let createdUsers = 0;

    if (needCreateAdmin && adminConfig && adminHash) {
      const check = await tx.user.findUnique({ where: { email: adminConfig.email } });
      if (!check) {
        const idTaken = await tx.user.findUnique({ where: { id: DEMO_ADMIN_ID } });
        await tx.user.create({
          data: {
            ...(idTaken ? {} : { id: DEMO_ADMIN_ID }),
            email: adminConfig.email,
            name: adminConfig.name,
            passwordHash: adminHash,
            role: 'ADMIN',
            active: true,
          },
        });
        createdAdmin = 1;
      }
    }

    for (const user of hashedUsers) {
      const exists = await tx.user.findUnique({ where: { id: user.id }, select: { id: true } });
      if (exists) continue;
      await tx.user.create({
        data: {
          id: user.id,
          email: user.email,
          name: user.name,
          passwordHash: user.passwordHash,
          role: user.role,
          active: true,
        },
      });
      createdUsers += 1;
    }

    return { createdAdmin, createdUsers };
  });

  console.log(
    `[identity] Seed complete: createdAdmin=${created.createdAdmin}, createdDemoUsers=${created.createdUsers}, skippedExisting=${skippedCount}`,
  );
  return { ...created, skippedExisting: skippedCount };
}

async function main(): Promise<void> {
  const flags = parseSeedCliFlags();
  const prisma = new PrismaClient();
  try {
    await runIdentityDemoSeed(prisma, flags);
  } finally {
    await prisma.$disconnect();
  }
}

const isCliEntry =
  Boolean(process.argv[1]) && pathToFileURL(resolve(process.argv[1]!)).href === import.meta.url;

if (isCliEntry) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Identity demo seed failed.');
    process.exitCode = 1;
  });
}
