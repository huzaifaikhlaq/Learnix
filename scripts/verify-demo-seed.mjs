import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  calculateInstructorEarning,
  DEMO_INSTRUCTORS,
  DEMO_STUDENTS,
  EXPECTED_DEMO_COUNTS,
} from '../packages/demo-fixtures/dist/index.js';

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

function runServiceVerify(serviceName, packageName, env) {
  const result = spawnSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      '-e',
      'NODE_ENV',
      serviceName,
      'pnpm',
      '--filter',
      packageName,
      'db:seed:demo',
      '--',
      '--verify',
    ],
    {
      env,
      encoding: 'utf8',
    },
  );
  if (result.status !== 0) {
    const stderr = result.stderr?.trim();
    throw new Error(
      `Verification command failed for ${serviceName}${stderr ? `: ${stderr}` : ''}`,
    );
  }
  const lines = result.stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith('{') && l.endsWith('}'));
  const jsonLine = lines[lines.length - 1];
  if (!jsonLine) {
    throw new Error(`Service ${serviceName} did not return JSON verification output.`);
  }
  return JSON.parse(jsonLine);
}

function assert(condition, message, failures) {
  if (!condition) failures.push(message);
}

const env = loadDotEnvIfPresent(process.env);
if (env.NODE_ENV !== 'development') {
  throw new Error('Demo verification is restricted to NODE_ENV=development.');
}

const identity = runServiceVerify('identity', '@learnix/identity', env);
const core = runServiceVerify('core', '@learnix/core', env);
const media = runServiceVerify('media', '@learnix/media', env);
const billing = runServiceVerify('billing', '@learnix/billing', env);

const failures = [];

// Identity checks
assert(identity.activeAdmins >= EXPECTED_DEMO_COUNTS.admins, `Expected >= 1 active admin, got ${identity.activeAdmins}`, failures);
assert(identity.instructors === EXPECTED_DEMO_COUNTS.instructors, `Expected ${EXPECTED_DEMO_COUNTS.instructors} demo instructors, got ${identity.instructors}`, failures);
assert(identity.students === EXPECTED_DEMO_COUNTS.students, `Expected ${EXPECTED_DEMO_COUNTS.students} demo students, got ${identity.students}`, failures);
assert(identity.missingDemoUserIds.length === 0, `Missing demo user IDs: ${identity.missingDemoUserIds.join(', ')}`, failures);
assert(identity.demoSessions === 0 && identity.demoRefreshTokens === 0, 'Demo users must not have pre-seeded auth sessions or refresh tokens.', failures);

// Core counts checks
assert(core.counts.courses === EXPECTED_DEMO_COUNTS.courses, `Expected ${EXPECTED_DEMO_COUNTS.courses} courses, got ${core.counts.courses}`, failures);
assert(core.counts.sections === EXPECTED_DEMO_COUNTS.sections, `Expected ${EXPECTED_DEMO_COUNTS.sections} sections, got ${core.counts.sections}`, failures);
assert(core.counts.lessons === EXPECTED_DEMO_COUNTS.lessons, `Expected ${EXPECTED_DEMO_COUNTS.lessons} lessons, got ${core.counts.lessons}`, failures);
assert(core.counts.quizzes === EXPECTED_DEMO_COUNTS.quizzes, `Expected ${EXPECTED_DEMO_COUNTS.quizzes} quizzes, got ${core.counts.quizzes}`, failures);
assert(core.counts.questions === EXPECTED_DEMO_COUNTS.questions, `Expected ${EXPECTED_DEMO_COUNTS.questions} questions, got ${core.counts.questions}`, failures);
assert(core.counts.options === EXPECTED_DEMO_COUNTS.options, `Expected ${EXPECTED_DEMO_COUNTS.options} options, got ${core.counts.options}`, failures);
assert(core.counts.liveClasses === EXPECTED_DEMO_COUNTS.liveClasses, `Expected ${EXPECTED_DEMO_COUNTS.liveClasses} live classes, got ${core.counts.liveClasses}`, failures);
assert(core.counts.enrollments === EXPECTED_DEMO_COUNTS.enrollments, `Expected ${EXPECTED_DEMO_COUNTS.enrollments} enrollments, got ${core.counts.enrollments}`, failures);
assert(core.counts.certificates === EXPECTED_DEMO_COUNTS.certificates, `Expected ${EXPECTED_DEMO_COUNTS.certificates} certificates, got ${core.counts.certificates}`, failures);

const instructorIds = new Set(DEMO_INSTRUCTORS.map((u) => u.id));
const studentIds = new Set(DEMO_STUDENTS.map((u) => u.id));
const courseMap = new Map(core.courses.map((c) => [c.id, c]));
const lessonMap = new Map(core.lessons.map((l) => [l.id, l]));
const mediaMap = new Map(media.assets.map((a) => [a.id, a]));
const orderMap = new Map(billing.orders.map((o) => [o.id, o]));
const enrollmentMap = new Map(core.enrollments.map((e) => [e.id, e]));

// Course & instructor references
for (const course of core.courses) {
  assert(instructorIds.has(course.instructorId), `Course ${course.id} references unknown instructor ${course.instructorId}`, failures);
}

// Live classes window ordering
for (const lc of core.liveClasses) {
  assert(courseMap.has(lc.courseId), `LiveClass ${lc.id} references missing course ${lc.courseId}`, failures);
  assert(Date.parse(lc.endsAt) > Date.parse(lc.startsAt), `LiveClass ${lc.id} has endsAt <= startsAt`, failures);
}

// Media counts, disk verification, and cross-service references
assert(media.counts.videoAssets === EXPECTED_DEMO_COUNTS.mediaAssets, `Expected ${EXPECTED_DEMO_COUNTS.mediaAssets} media assets, got ${media.counts.videoAssets}`, failures);
assert(media.counts.readyAssets === EXPECTED_DEMO_COUNTS.readyMediaAssets, `Expected ${EXPECTED_DEMO_COUNTS.readyMediaAssets} READY media assets, got ${media.counts.readyAssets}`, failures);
assert(media.counts.pendingOrQueuedJobs === 0, `Expected 0 pending/queued/processing media jobs, got ${media.counts.pendingOrQueuedJobs}`, failures);

for (const disk of media.diskResults) {
  assert(disk.filesValid, `Media asset ${disk.id} (${disk.status}) failed disk HLS verification.`, failures);
}

for (const asset of media.assets) {
  const lesson = lessonMap.get(asset.lessonId);
  assert(lesson !== undefined, `Media asset ${asset.id} references missing lesson ${asset.lessonId}`, failures);
  assert(courseMap.has(asset.courseId), `Media asset ${asset.id} references missing course ${asset.courseId}`, failures);
  assert(instructorIds.has(asset.instructorId), `Media asset ${asset.id} references missing instructor ${asset.instructorId}`, failures);
  if (lesson) {
    assert(lesson.courseId === asset.courseId, `Media asset ${asset.id} courseId mismatch with lesson ${lesson.id}`, failures);
  }
}

for (const lesson of core.lessons) {
  const course = courseMap.get(lesson.courseId);
  if (lesson.mediaAssetId) {
    const asset = mediaMap.get(lesson.mediaAssetId);
    assert(asset !== undefined, `Lesson ${lesson.id} points to missing media asset ${lesson.mediaAssetId}`, failures);
    if (asset) {
      assert(asset.status === 'READY', `Lesson ${lesson.id} points to non-READY media asset ${asset.id}`, failures);
      assert(asset.lessonId === lesson.id && asset.courseId === lesson.courseId, `Lesson ${lesson.id} asset cross-reference mismatch`, failures);
    }
  } else if (lesson.kind === 'VIDEO' && course?.status === 'PUBLISHED') {
    failures.push(`Published video lesson ${lesson.id} has no attached READY mediaAssetId.`);
  }
}

// Billing counts and mathematical consistency
assert(billing.counts.orders === EXPECTED_DEMO_COUNTS.orders, `Expected ${EXPECTED_DEMO_COUNTS.orders} orders, got ${billing.counts.orders}`, failures);
assert(billing.counts.paidOrders === EXPECTED_DEMO_COUNTS.paidOrders, `Expected ${EXPECTED_DEMO_COUNTS.paidOrders} paid orders, got ${billing.counts.paidOrders}`, failures);
assert(billing.counts.payments === EXPECTED_DEMO_COUNTS.payments, `Expected ${EXPECTED_DEMO_COUNTS.payments} payments, got ${billing.counts.payments}`, failures);
assert(billing.counts.earnings === EXPECTED_DEMO_COUNTS.earnings, `Expected ${EXPECTED_DEMO_COUNTS.earnings} earnings, got ${billing.counts.earnings}`, failures);
assert(billing.counts.fulfillmentTasks === EXPECTED_DEMO_COUNTS.fulfillmentTasks, `Expected ${EXPECTED_DEMO_COUNTS.fulfillmentTasks} fulfillment tasks, got ${billing.counts.fulfillmentTasks}`, failures);
assert(billing.counts.activeFulfillmentTasks === 0, `Expected 0 active fulfillment tasks, got ${billing.counts.activeFulfillmentTasks}`, failures);
assert(billing.counts.demoWebhookEvents === 0, `Expected 0 fabricated demo webhook events, got ${billing.counts.demoWebhookEvents}`, failures);

const paymentByOrderId = new Map(billing.payments.map((p) => [p.orderId, p]));
const earningByPaymentId = new Map(billing.earnings.map((e) => [e.paymentId, e]));
const taskByOrderId = new Map(billing.fulfillmentTasks.map((t) => [t.orderId, t]));
const enrollmentByOrderId = new Map(
  core.enrollments.filter((e) => e.billingOrderId).map((e) => [e.billingOrderId, e]),
);

for (const order of billing.orders) {
  assert(studentIds.has(order.userId), `Order ${order.id} references unknown student ${order.userId}`, failures);
  const course = courseMap.get(order.courseId);
  assert(course !== undefined, `Order ${order.id} references missing course ${order.courseId}`, failures);
  if (course) {
    assert(course.instructorId === order.instructorId, `Order ${order.id} instructorId mismatch`, failures);
    assert(course.priceCents === order.amountCents, `Order ${order.id} amountCents mismatch`, failures);
  }
  const payment = paymentByOrderId.get(order.id);
  const task = taskByOrderId.get(order.id);
  const enrollment = enrollmentByOrderId.get(order.id);

  if (order.status === 'PAID') {
    assert(payment !== undefined, `PAID order ${order.id} missing Payment`, failures);
    assert(task !== undefined && task.status === 'DONE', `PAID order ${order.id} missing DONE FulfillmentTask`, failures);
    assert(enrollment !== undefined && enrollment.source === 'PAID', `PAID order ${order.id} missing linked PAID Enrollment`, failures);
    if (payment) {
      assert(payment.amountCents === order.amountCents && payment.currency === order.currency, `Payment ${payment.id} amount/currency mismatch`, failures);
      const earning = earningByPaymentId.get(payment.id);
      assert(earning !== undefined, `Payment ${payment.id} missing InstructorEarning`, failures);
      if (earning) {
        const expected = calculateInstructorEarning(payment.amountCents, billing.sharePercent);
        assert(
          earning.grossCents === expected.grossCents &&
            earning.netCents === expected.netCents &&
            earning.platformFeeCents === expected.platformFeeCents &&
            earning.platformFeeCents + earning.netCents === earning.grossCents,
          `InstructorEarning ${earning.id} math mismatch`,
          failures,
        );
      }
    }
    if (enrollment) {
      assert(enrollment.userId === order.userId && enrollment.courseId === order.courseId, `Enrollment ${enrollment.id} does not match order ${order.id}`, failures);
    }
  } else {
    assert(payment === undefined, `Non-PAID order ${order.id} (${order.status}) should not have a Payment`, failures);
    assert(enrollment === undefined, `Non-PAID order ${order.id} (${order.status}) should not have an Enrollment`, failures);
  }
}

// Enrollment checks
for (const enrollment of core.enrollments) {
  assert(studentIds.has(enrollment.userId), `Enrollment ${enrollment.id} references unknown student ${enrollment.userId}`, failures);
  const course = courseMap.get(enrollment.courseId);
  assert(course !== undefined && course.status === 'PUBLISHED', `Enrollment ${enrollment.id} course must be PUBLISHED`, failures);
  if (enrollment.source === 'FREE') {
    assert(enrollment.billingOrderId === null, `FREE enrollment ${enrollment.id} must have null billingOrderId`, failures);
    if (course) assert(course.priceCents === 0, `FREE enrollment ${enrollment.id} points to paid course`, failures);
  } else {
    assert(enrollment.billingOrderId !== null && orderMap.has(enrollment.billingOrderId), `PAID enrollment ${enrollment.id} missing valid billingOrderId`, failures);
  }
}

// Quiz scoring checks
for (const attempt of core.attempts) {
  assert(attempt.answers.length === 10, `QuizAttempt ${attempt.id} expected 10 answers, got ${attempt.answers.length}`, failures);
  let sumPoints = 0;
  let maxPoints = 0;
  for (const ans of attempt.answers) {
    assert(ans.selectedOptionQuestionId === ans.questionId, `QuizAttempt ${attempt.id} answer option mismatch`, failures);
    const expectedAward = ans.selectedOptionIsCorrect ? ans.questionPoints : 0;
    assert(ans.awardedPoints === expectedAward, `QuizAttempt ${attempt.id} awardedPoints mismatch`, failures);
    sumPoints += ans.awardedPoints;
    maxPoints += ans.questionPoints;
  }
  const expectedPercent = Math.floor((sumPoints / maxPoints) * 100);
  assert(attempt.scorePoints === sumPoints && attempt.maxPoints === maxPoints, `QuizAttempt ${attempt.id} totals mismatch`, failures);
  assert(attempt.percent === expectedPercent, `QuizAttempt ${attempt.id} percent mismatch`, failures);
  assert(attempt.passed === (expectedPercent >= attempt.passPercent), `QuizAttempt ${attempt.id} passed flag mismatch`, failures);
}

// Certificate eligibility checks
const requiredLessonsByCourse = new Map();
for (const lesson of core.lessons) {
  if (!lesson.required) continue;
  const list = requiredLessonsByCourse.get(lesson.courseId) ?? [];
  list.push(lesson.id);
  requiredLessonsByCourse.set(lesson.courseId, list);
}
const requiredQuizzesByCourse = new Map();
for (const quiz of core.quizzes) {
  if (!quiz.required) continue;
  const list = requiredQuizzesByCourse.get(quiz.courseId) ?? [];
  list.push(quiz.id);
  requiredQuizzesByCourse.set(quiz.courseId, list);
}

for (const cert of core.certificates) {
  const enrollment = enrollmentMap.get(cert.enrollmentId);
  assert(enrollment !== undefined, `Certificate ${cert.id} references missing enrollment ${cert.enrollmentId}`, failures);
  if (!enrollment) continue;
  const completedLessons = new Set(
    enrollment.progress.filter((p) => p.completedAt !== null).map((p) => p.lessonId),
  );
  const passedQuizzes = new Set(
    enrollment.quizAttempts.filter((a) => a.passed).map((a) => a.quizId),
  );
  const reqLessons = requiredLessonsByCourse.get(enrollment.courseId) ?? [];
  const reqQuizzes = requiredQuizzesByCourse.get(enrollment.courseId) ?? [];
  assert(reqLessons.every((id) => completedLessons.has(id)), `Certificate ${cert.id} enrollment missing required lessons`, failures);
  assert(reqQuizzes.every((id) => passedQuizzes.has(id)), `Certificate ${cert.id} enrollment missing required passed quizzes`, failures);
}

if (failures.length > 0) {
  console.error('Demo seed verification FAILED:');
  for (const failure of failures) {
    console.error(` - ${failure}`);
  }
  process.exit(1);
}

console.log('Demo seed verification PASSED:');
console.log(
  JSON.stringify(
    {
      identity: {
        activeAdmins: identity.activeAdmins,
        instructors: identity.instructors,
        students: identity.students,
      },
      core: core.counts,
      media: media.counts,
      billing: billing.counts,
    },
    null,
    2,
  ),
);
