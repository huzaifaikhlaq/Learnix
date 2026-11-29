import { spawnSync } from 'node:child_process';

const packages = [
  '@learnix/identity',
  '@learnix/core',
  '@learnix/media',
  '@learnix/billing',
];
const env = {
  ...process.env,
  DATABASE_URL: process.env.DATABASE_URL ?? 'postgresql://generate:generate@localhost:5432/generate',
};
for (const packageName of packages) {
  const result = spawnSync(
    'pnpm',
    ['--filter', packageName, 'exec', 'prisma', 'generate', '--schema', 'prisma/schema.prisma'],
    { env, stdio: 'inherit', shell: process.platform === 'win32' },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}
