import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function loadDotEnvIfPresent(env) {
  const envPath = resolve('.env');
  if (!existsSync(envPath)) return env;
  const merged = { ...env };
  const raw = readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (merged[key] === undefined) {
      merged[key] = value;
    }
  }
  return merged;
}

function validateHostPreflight(env) {
  if (env.NODE_ENV !== 'development') {
    throw new Error('Demo seeding is restricted to NODE_ENV=development.');
  }
  if (env.DEMO_SEED_ENABLED !== 'true') {
    throw new Error('Demo seeding requires DEMO_SEED_ENABLED=true.');
  }
  const demoPassword = env.DEMO_SEED_PASSWORD;
  if (!demoPassword || demoPassword.length < 12 || demoPassword.length > 128) {
    throw new Error('Set DEMO_SEED_PASSWORD explicitly with 12 to 128 characters.');
  }
}

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const env = loadDotEnvIfPresent(process.env);
validateHostPreflight(env);

const forwardedEnvNames = [
  'NODE_ENV',
  'DEMO_SEED_ENABLED',
  'DEMO_SEED_PASSWORD',
  'INITIAL_ADMIN_EMAIL',
  'INITIAL_ADMIN_NAME',
  'INITIAL_ADMIN_PASSWORD',
].filter((name) => env[name] !== undefined && env[name] !== '');

const envFlags = forwardedEnvNames.flatMap((name) => ['-e', name]);
const dryRunFlag = dryRun ? ['--dry-run'] : [];

const steps = [
  {
    label: '1/6 Identity demo users',
    service: 'identity',
    pkg: '@learnix/identity',
    scriptArgs: [...dryRunFlag],
  },
  {
    label: '2/6 Core courses, sections, lessons, quizzes, and live classes',
    service: 'core',
    pkg: '@learnix/core',
    scriptArgs: ['--phase=catalog', ...dryRunFlag],
  },
  {
    label: '3/6 Media local assets and HLS streams',
    service: 'media',
    pkg: '@learnix/media',
    scriptArgs: [...dryRunFlag],
  },
  {
    label: '4/6 Billing orders, payments, earnings, and completed fulfillment tasks',
    service: 'billing',
    pkg: '@learnix/billing',
    scriptArgs: [...dryRunFlag],
  },
  {
    label: '5/6 Core enrollments, progress, quiz attempts, and certificates',
    service: 'core',
    pkg: '@learnix/core',
    scriptArgs: ['--phase=enrollments', ...dryRunFlag],
  },
];

console.log(
  dryRun
    ? 'Starting Learnix demo seed DRY RUN (no database or media writes)...'
    : 'Starting Learnix demo seed workflow...',
);

for (const step of steps) {
  console.log(`\n==> Step ${step.label}`);
  const execArgs = [
    'compose',
    'exec',
    '-T',
    ...envFlags,
    step.service,
    'pnpm',
    '--filter',
    step.pkg,
    'db:seed:demo',
    ...(step.scriptArgs.length > 0 ? ['--', ...step.scriptArgs] : []),
  ];
  const result = spawnSync('docker', execArgs, {
    env,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

if (dryRun) {
  console.log('\n==> Step 6/6 Cross-service verification skipped in --dry-run mode.');
  console.log('Dry run completed with zero writes.');
} else {
  console.log('\n==> Step 6/6 Cross-service verification');
  const verifyResult = spawnSync('node', ['scripts/verify-demo-seed.mjs'], {
    env,
    stdio: 'inherit',
  });
  if (verifyResult.status !== 0) {
    process.exit(verifyResult.status ?? 1);
  }
}
