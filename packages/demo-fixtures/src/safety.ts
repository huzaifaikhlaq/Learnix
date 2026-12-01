export type LearnixServiceName = 'identity' | 'core' | 'media' | 'billing';

export const EXPECTED_SERVICE_DATABASES: Record<LearnixServiceName, string> = {
  identity: '/learnix_identity',
  core: '/learnix_core',
  media: '/learnix_media',
  billing: '/learnix_billing',
};

const ALLOWED_LOCAL_DB_HOSTS = new Set(['localhost', '127.0.0.1', 'postgres']);

export type DemoSafetyOptions = {
  requireDemoPassword?: boolean;
  requireSeedEnabled?: boolean;
};

/**
 * Validates that demo seeding is explicitly enabled in local development and targets
 * only the expected local database for the given service. Never exposes DATABASE_URL.
 */
export function assertDemoSeedSafe(
  service: LearnixServiceName,
  env: NodeJS.ProcessEnv = process.env,
  options: DemoSafetyOptions = {},
): void {
  const { requireDemoPassword = false, requireSeedEnabled = true } = options;

  if (env.NODE_ENV !== 'development') {
    throw new Error('Demo seeding is restricted to NODE_ENV=development.');
  }

  if (requireSeedEnabled && env.DEMO_SEED_ENABLED !== 'true') {
    throw new Error('Demo seeding requires DEMO_SEED_ENABLED=true.');
  }

  validateLocalDatabaseUrl(service, env.DATABASE_URL);

  if (requireDemoPassword) {
    validateDemoPassword(env.DEMO_SEED_PASSWORD);
  }
}

/**
 * Validates read-only demo verification against a local development service database.
 */
export function assertDemoVerifySafe(
  service: LearnixServiceName,
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (env.NODE_ENV !== 'development') {
    throw new Error('Demo verification is restricted to NODE_ENV=development.');
  }
  validateLocalDatabaseUrl(service, env.DATABASE_URL);
}

/**
 * Validates that DATABASE_URL points to a local host and the exact service database.
 */
export function validateLocalDatabaseUrl(
  service: LearnixServiceName,
  rawDatabaseUrl: string | undefined,
): void {
  if (!rawDatabaseUrl || !rawDatabaseUrl.trim()) {
    throw new Error(`DATABASE_URL is required for ${service} demo seeding.`);
  }

  let parsed: URL;
  try {
    parsed = new URL(rawDatabaseUrl);
  } catch {
    throw new Error(`DATABASE_URL for ${service} is not a valid URL.`);
  }

  if (!['postgresql:', 'postgres:'].includes(parsed.protocol)) {
    throw new Error(`Refusing non-PostgreSQL database for ${service}.`);
  }

  const expectedPath = EXPECTED_SERVICE_DATABASES[service];
  if (parsed.pathname !== expectedPath) {
    throw new Error(
      `Refusing to seed ${service}: database name must be ${expectedPath.slice(1)}.`,
    );
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_LOCAL_DB_HOSTS.has(hostname)) {
    throw new Error(
      `Refusing to seed remote ${service} database host "${hostname}".`,
    );
  }
}

/**
 * Validates the explicit demo password used for synthetic instructors and students.
 */
export function validateDemoPassword(password: string | undefined): string {
  if (!password || password.length < 12 || password.length > 128) {
    throw new Error(
      'Set DEMO_SEED_PASSWORD explicitly with 12 to 128 characters.',
    );
  }
  return password;
}

export type SeedCliFlags = {
  dryRun: boolean;
  verify: boolean;
  phase: 'catalog' | 'enrollments' | 'all';
};

/**
 * Parses CLI flags passed to service demo seed scripts.
 */
export function parseSeedCliFlags(argv: string[] = process.argv.slice(2)): SeedCliFlags {
  const dryRun = argv.includes('--dry-run');
  const verify = argv.includes('--verify');
  const phaseArg = argv.find((arg) => arg.startsWith('--phase='));
  const rawPhase = phaseArg?.slice('--phase='.length);
  let phase: SeedCliFlags['phase'] = 'all';
  if (rawPhase !== undefined) {
    if (rawPhase !== 'catalog' && rawPhase !== 'enrollments' && rawPhase !== 'all') {
      throw new Error(`Unsupported --phase value "${rawPhase}".`);
    }
    phase = rawPhase;
  }
  return { dryRun, verify, phase };
}
