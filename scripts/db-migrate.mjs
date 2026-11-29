import { spawnSync } from 'node:child_process';

const services = [
  ['identity', '@learnix/identity'],
  ['core', '@learnix/core'],
  ['media', '@learnix/media'],
  ['billing', '@learnix/billing'],
];
for (const [serviceName, packageName] of services) {
  const result = spawnSync(
    'docker',
    ['compose', 'exec', '-T', serviceName, 'pnpm', '--filter', packageName, 'db:migrate'],
    { stdio: 'inherit', shell: process.platform === 'win32' },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}
