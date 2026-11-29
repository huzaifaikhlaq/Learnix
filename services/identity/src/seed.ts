import 'dotenv/config';
import argon2 from 'argon2';
import { PrismaClient } from '../generated/client/index.js';

async function main(): Promise<void> {
  if (process.env.NODE_ENV !== 'development') {
    throw new Error('Identity seed is restricted to NODE_ENV=development.');
  }
  const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const name = process.env.INITIAL_ADMIN_NAME?.trim();
  const password = process.env.INITIAL_ADMIN_PASSWORD;
  if (!email || !name || !password || password.length < 12) {
    throw new Error('Set INITIAL_ADMIN_EMAIL, INITIAL_ADMIN_NAME, and a 12+ character INITIAL_ADMIN_PASSWORD explicitly.');
  }
  const databaseUrl = new URL(process.env.DATABASE_URL ?? '');
  if (
    databaseUrl.pathname !== '/learnix_identity' ||
    !['localhost', '127.0.0.1', 'postgres'].includes(databaseUrl.hostname)
  ) {
    throw new Error('Refusing to seed a non-local Identity database.');
  }

  const prisma = new PrismaClient();
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      if (existing.role === 'ADMIN' && existing.active) {
        console.log('Initial administrator already exists; no changes made.');
        return;
      }
      throw new Error('Email already belongs to a non-admin account; no changes made.');
    }
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await prisma.user.create({
      data: { email, name, passwordHash, role: 'ADMIN', active: true },
    });
    console.log('Created the explicitly configured local administrator.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Identity seed failed.');
  process.exitCode = 1;
});
