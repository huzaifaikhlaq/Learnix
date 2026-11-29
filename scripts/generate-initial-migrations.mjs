import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const migrations = [
  {
    service: 'identity',
    packageName: '@learnix/identity',
    constraints: [
      'ALTER TABLE "users" ADD CONSTRAINT "users_email_normalized_check" CHECK ("email" = lower(btrim("email")));',
      'CREATE UNIQUE INDEX "refresh_tokens_one_active_per_session_idx" ON "refresh_tokens"("sessionId") WHERE "usedAt" IS NULL AND "revokedAt" IS NULL;',
    ],
  },
  {
    service: 'core',
    packageName: '@learnix/core',
    constraints: [
      'ALTER TABLE "courses" ADD CONSTRAINT "courses_price_nonnegative_check" CHECK ("priceCents" >= 0);',
      'ALTER TABLE "sections" ADD CONSTRAINT "sections_position_positive_check" CHECK ("position" > 0);',
      'ALTER TABLE "lessons" ADD CONSTRAINT "lessons_position_positive_check" CHECK ("position" > 0);',
      'ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_pass_percent_check" CHECK ("passPercent" BETWEEN 0 AND 100);',
      'ALTER TABLE "questions" ADD CONSTRAINT "questions_position_points_check" CHECK ("position" > 0 AND "points" > 0);',
      'ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_score_check" CHECK ("scorePoints" >= 0 AND "maxPoints" > 0 AND "scorePoints" <= "maxPoints" AND "percent" BETWEEN 0 AND 100);',
      'ALTER TABLE "quiz_answers" ADD CONSTRAINT "quiz_answers_awarded_points_check" CHECK ("awardedPoints" >= 0);',
      'ALTER TABLE "live_classes" ADD CONSTRAINT "live_classes_time_order_check" CHECK ("endsAt" > "startsAt");',
    ],
  },
  {
    service: 'media',
    packageName: '@learnix/media',
    constraints: [
      'ALTER TABLE "video_assets" ADD CONSTRAINT "video_assets_size_positive_check" CHECK ("sizeBytes" > 0);',
      'ALTER TABLE "video_assets" ADD CONSTRAINT "video_assets_duration_nonnegative_check" CHECK ("durationSeconds" IS NULL OR "durationSeconds" >= 0);',
      'ALTER TABLE "processing_jobs" ADD CONSTRAINT "processing_jobs_attempts_nonnegative_check" CHECK ("attempts" >= 0);',
    ],
  },
  {
    service: 'billing',
    packageName: '@learnix/billing',
    constraints: [
      'ALTER TABLE "orders" ADD CONSTRAINT "orders_amount_nonnegative_check" CHECK ("amountCents" >= 0);',
      'ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_positive_check" CHECK ("amountCents" > 0);',
      'ALTER TABLE "instructor_earnings" ADD CONSTRAINT "instructor_earnings_amounts_check" CHECK ("grossCents" >= 0 AND "platformFeeCents" >= 0 AND "netCents" >= 0 AND "platformFeeCents" + "netCents" = "grossCents");',
      'ALTER TABLE "fulfillment_tasks" ADD CONSTRAINT "fulfillment_tasks_attempts_nonnegative_check" CHECK ("attempts" >= 0);',
      'CREATE UNIQUE INDEX "orders_one_active_checkout_per_course" ON "orders"("userId", "courseId") WHERE "status" IN ($$PENDING$$, $$PAID$$);',
    ],
  },
];

for (const { service, packageName, constraints } of migrations) {
  const result = spawnSync(
    'pnpm',
    [
      '--filter',
      packageName,
      'exec',
      'prisma',
      'migrate',
      'diff',
      '--from-empty',
      '--to-schema-datamodel',
      'prisma/schema.prisma',
      '--script',
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], shell: process.platform === 'win32' },
  );
  if (result.status !== 0) {
    throw new Error('Prisma migration generation failed for ' + service + '.');
  }
  const migrationDir = resolve('services', service, 'prisma', 'migrations', '20261129000000_initial_schema');
  if (existsSync(migrationDir)) {
    throw new Error('Initial migration already exists for ' + service + '; refusing to overwrite migration history.');
  }
  mkdirSync(migrationDir, { recursive: true });
  const sql = result.stdout.trimEnd() + '\n\n' + constraints.join('\n') + '\n';
  writeFileSync(resolve(migrationDir, 'migration.sql'), sql, 'utf8');
  writeFileSync(
    resolve('services', service, 'prisma', 'migrations', 'migration_lock.toml'),
    'provider = "postgresql"\n',
    'utf8',
  );
  console.log('Generated initial migration for ' + service + '.');
}
