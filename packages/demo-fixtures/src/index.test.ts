import { describe, expect, it } from 'vitest';
import {
  assertDemoSeedSafe,
  assertDemoVerifySafe,
  calculateInstructorEarning,
  DEMO_ADMIN_ID,
  DEMO_CERTIFICATES,
  DEMO_COURSES,
  DEMO_ENROLLMENTS,
  DEMO_INSTRUCTORS,
  DEMO_LESSON_PROGRESS,
  DEMO_LIVE_CLASSES,
  DEMO_MEDIA_ASSETS,
  DEMO_ORDERS,
  DEMO_QUIZ_ATTEMPTS,
  DEMO_STUDENTS,
  deterministicUuid,
  EXPECTED_DEMO_COUNTS,
  validateLocalDatabaseUrl,
} from './index.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validLocalEnv(service: 'identity' | 'core' | 'media' | 'billing'): NodeJS.ProcessEnv {
  return {
    NODE_ENV: 'development',
    DEMO_SEED_ENABLED: 'true',
    DEMO_SEED_PASSWORD: 'demo-local-password-1234',
    DATABASE_URL: `postgresql://user:pass@localhost:5432/learnix_${service}?schema=public`,
  };
}

describe('demo seed safety guards', () => {
  it('rejects non-development NODE_ENV', () => {
    const env = { ...validLocalEnv('identity'), NODE_ENV: 'production' };
    expect(() => assertDemoSeedSafe('identity', env, { requireDemoPassword: true })).toThrow(
      /NODE_ENV=development/,
    );
    expect(() => assertDemoVerifySafe('identity', env)).toThrow(/NODE_ENV=development/);
  });

  it('rejects missing DEMO_SEED_ENABLED=true', () => {
    const env = { ...validLocalEnv('core'), DEMO_SEED_ENABLED: 'false' };
    expect(() => assertDemoSeedSafe('core', env)).toThrow(/DEMO_SEED_ENABLED=true/);
    const unsetEnv = { ...validLocalEnv('core') };
    delete unsetEnv.DEMO_SEED_ENABLED;
    expect(() => assertDemoSeedSafe('core', unsetEnv)).toThrow(/DEMO_SEED_ENABLED=true/);
  });

  it('rejects missing or short DEMO_SEED_PASSWORD when required', () => {
    const missingEnv = { ...validLocalEnv('identity') };
    delete missingEnv.DEMO_SEED_PASSWORD;
    expect(() =>
      assertDemoSeedSafe('identity', missingEnv, { requireDemoPassword: true }),
    ).toThrow(/DEMO_SEED_PASSWORD/);

    const shortEnv = { ...validLocalEnv('identity'), DEMO_SEED_PASSWORD: 'short' };
    expect(() =>
      assertDemoSeedSafe('identity', shortEnv, { requireDemoPassword: true }),
    ).toThrow(/12 to 128/);
  });

  it('rejects remote or mismatched database URLs without leaking credentials', () => {
    expect(() =>
      validateLocalDatabaseUrl(
        'core',
        'postgresql://core_user:supersecret@db.prod.example.com:5432/learnix_core',
      ),
    ).toThrow(/remote core database host/);

    try {
      validateLocalDatabaseUrl(
        'billing',
        'postgresql://billing_user:supersecret@rds.amazonaws.com:5432/learnix_billing',
      );
    } catch (error) {
      expect(error instanceof Error ? error.message : '').not.toContain('supersecret');
    }

    expect(() =>
      validateLocalDatabaseUrl('media', 'postgresql://user:pass@postgres:5432/learnix_core'),
    ).toThrow(/learnix_media/);

    expect(() => validateLocalDatabaseUrl('identity', '')).toThrow(/DATABASE_URL is required/);
  });

  it('accepts local Docker Compose and loopback PostgreSQL URLs', () => {
    expect(() =>
      assertDemoSeedSafe('identity', validLocalEnv('identity'), { requireDemoPassword: true }),
    ).not.toThrow();
    expect(() =>
      validateLocalDatabaseUrl('core', 'postgresql://core_user:pw@postgres:5432/learnix_core'),
    ).not.toThrow();
    expect(() =>
      validateLocalDatabaseUrl('media', 'postgresql://media_user:pw@127.0.0.1:5432/learnix_media'),
    ).not.toThrow();
  });
});

describe('deterministic demo fixture integrity', () => {
  it('generates deterministic RFC-4122 UUIDs with zero collisions', () => {
    expect(deterministicUuid('course', 'js-fundamentals')).toBe(
      deterministicUuid('course', 'js-fundamentals'),
    );
    expect(DEMO_ADMIN_ID).toMatch(UUID_REGEX);

    const allIds = [
      DEMO_ADMIN_ID,
      ...DEMO_INSTRUCTORS.map((u) => u.id),
      ...DEMO_STUDENTS.map((u) => u.id),
      ...DEMO_COURSES.map((c) => c.id),
      ...DEMO_COURSES.flatMap((c) => c.sections.map((s) => s.id)),
      ...DEMO_COURSES.flatMap((c) => c.sections.flatMap((s) => s.lessons.map((l) => l.id))),
      ...DEMO_COURSES.map((c) => c.quiz.id),
      ...DEMO_COURSES.flatMap((c) => c.quiz.questions.map((q) => q.id)),
      ...DEMO_COURSES.flatMap((c) => c.quiz.questions.flatMap((q) => q.options.map((o) => o.id))),
      ...DEMO_LIVE_CLASSES.map((lc) => lc.id),
      ...DEMO_MEDIA_ASSETS.map((a) => a.id),
      ...DEMO_ORDERS.map((o) => o.id),
      ...DEMO_ENROLLMENTS.map((e) => e.id),
      ...DEMO_LESSON_PROGRESS.map((p) => p.id),
      ...DEMO_QUIZ_ATTEMPTS.map((a) => a.id),
      ...DEMO_QUIZ_ATTEMPTS.flatMap((a) => a.answers.map((ans) => ans.id)),
      ...DEMO_CERTIFICATES.map((cert) => cert.id),
    ];

    for (const id of allIds) {
      expect(id).toMatch(UUID_REGEX);
    }
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it('matches expected entity counts and realistic non-placeholder content', () => {
    expect(EXPECTED_DEMO_COUNTS.instructors).toBe(5);
    expect(EXPECTED_DEMO_COUNTS.students).toBe(30);
    expect(EXPECTED_DEMO_COUNTS.courses).toBe(12);
    expect(EXPECTED_DEMO_COUNTS.sections).toBe(36);
    expect(EXPECTED_DEMO_COUNTS.lessons).toBe(108);
    expect(EXPECTED_DEMO_COUNTS.quizzes).toBe(12);
    expect(EXPECTED_DEMO_COUNTS.questions).toBe(120);
    expect(EXPECTED_DEMO_COUNTS.options).toBe(480);
    expect(EXPECTED_DEMO_COUNTS.liveClasses).toBe(6);
    expect(EXPECTED_DEMO_COUNTS.enrollments).toBe(60);
    expect(EXPECTED_DEMO_COUNTS.orders).toBe(30);
    expect(EXPECTED_DEMO_COUNTS.certificates).toBe(10);

    const emails = [...DEMO_INSTRUCTORS, ...DEMO_STUDENTS].map((u) => u.email);
    expect(new Set(emails).size).toBe(35);

    const statuses = new Set(DEMO_COURSES.map((c) => c.status));
    expect(statuses).toEqual(new Set(['PUBLISHED', 'DRAFT', 'ARCHIVED']));
    expect(DEMO_COURSES.some((c) => c.priceCents === 0)).toBe(true);
    expect(DEMO_COURSES.some((c) => c.priceCents > 0)).toBe(true);

    const serializedText = JSON.stringify(DEMO_COURSES).toLowerCase();
    expect(serializedText).not.toContain('lorem ipsum');
  });

  it('maintains valid cross-service user, course, lesson, and media references', () => {
    const instructorIds = new Set(DEMO_INSTRUCTORS.map((i) => i.id));
    const courseById = new Map(DEMO_COURSES.map((c) => [c.id, c]));
    const lessonById = new Map(
      DEMO_COURSES.flatMap((c) => c.sections.flatMap((s) => s.lessons)).map((l) => [l.id, l]),
    );
    const assetById = new Map(DEMO_MEDIA_ASSETS.map((a) => [a.id, a]));

    for (const course of DEMO_COURSES) {
      expect(instructorIds.has(course.instructorId)).toBe(true);
      expect(course.quiz.questions).toHaveLength(10);
      for (const question of course.quiz.questions) {
        expect(question.options).toHaveLength(4);
        expect(question.options.filter((o) => o.isCorrect)).toHaveLength(1);
      }
      for (const lesson of course.sections.flatMap((s) => s.lessons)) {
        if (lesson.kind === 'VIDEO' && course.status === 'PUBLISHED') {
          expect(lesson.mediaAssetId).not.toBeNull();
          const asset = assetById.get(lesson.mediaAssetId!);
          expect(asset?.status).toBe('READY');
          expect(asset?.hlsPrefix).toBeTruthy();
        }
      }
    }

    for (const asset of DEMO_MEDIA_ASSETS) {
      const lesson = lessonById.get(asset.lessonId);
      const course = courseById.get(asset.courseId);
      expect(lesson).toBeDefined();
      expect(course).toBeDefined();
      expect(lesson?.courseId).toBe(asset.courseId);
      expect(course?.instructorId).toBe(asset.instructorId);
    }

    for (const lc of DEMO_LIVE_CLASSES) {
      expect(courseById.has(lc.courseId)).toBe(true);
      expect(Date.parse(lc.endsAt)).toBeGreaterThan(Date.parse(lc.startsAt));
    }
  });

  it('maintains enrollment, quiz score, certificate eligibility, and billing consistency', () => {
    const studentIds = new Set(DEMO_STUDENTS.map((s) => s.id));
    const courseById = new Map(DEMO_COURSES.map((c) => [c.id, c]));
    const orderById = new Map(DEMO_ORDERS.map((o) => [o.id, o]));

    // Unique (userId, courseId) for active PENDING/PAID orders
    const activeOrderPairs = new Set<string>();
    for (const order of DEMO_ORDERS) {
      expect(studentIds.has(order.userId)).toBe(true);
      const course = courseById.get(order.courseId);
      expect(course).toBeDefined();
      expect(course?.instructorId).toBe(order.instructorId);
      expect(course?.priceCents).toBe(order.amountCents);
      expect(Number.isInteger(order.amountCents)).toBe(true);
      expect(order.amountCents).toBeGreaterThan(0);

      if (order.status === 'PENDING' || order.status === 'PAID') {
        const pair = `${order.userId}:${order.courseId}`;
        expect(activeOrderPairs.has(pair)).toBe(false);
        activeOrderPairs.add(pair);
      }

      if (order.status === 'PAID') {
        expect(order.fulfillmentStatus).toBe('DONE');
        expect(order.stripePaymentIntentId).toMatch(/^pi_demo_/);
        const calc = calculateInstructorEarning(order.amountCents, 80);
        expect(calc.platformFeeCents + calc.netCents).toBe(calc.grossCents);
        expect(calc.netCents).toBe(Math.floor((order.amountCents * 80) / 100));
      }
    }

    // Enrollments consistency
    const enrollmentPairs = new Set<string>();
    const enrollmentById = new Map(DEMO_ENROLLMENTS.map((e) => [e.id, e]));
    for (const enrollment of DEMO_ENROLLMENTS) {
      expect(studentIds.has(enrollment.userId)).toBe(true);
      const course = courseById.get(enrollment.courseId);
      expect(course?.status).toBe('PUBLISHED');
      const pair = `${enrollment.userId}:${enrollment.courseId}`;
      expect(enrollmentPairs.has(pair)).toBe(false);
      enrollmentPairs.add(pair);

      if (enrollment.source === 'FREE') {
        expect(enrollment.billingOrderId).toBeNull();
        expect(course?.priceCents).toBe(0);
      } else {
        const order = orderById.get(enrollment.billingOrderId!);
        expect(order?.status).toBe('PAID');
        expect(order?.fulfillmentStatus).toBe('DONE');
        expect(order?.userId).toBe(enrollment.userId);
        expect(order?.courseId).toBe(enrollment.courseId);
      }
    }

    // Quiz attempts consistency
    expect(DEMO_QUIZ_ATTEMPTS.some((a) => a.passed)).toBe(true);
    expect(DEMO_QUIZ_ATTEMPTS.some((a) => !a.passed)).toBe(true);
    for (const attempt of DEMO_QUIZ_ATTEMPTS) {
      const enrollment = enrollmentById.get(attempt.enrollmentId)!;
      const course = courseById.get(enrollment.courseId)!;
      expect(attempt.quizId).toBe(course.quiz.id);
      expect(attempt.answers).toHaveLength(10);
      const sum = attempt.answers.reduce((acc, a) => acc + a.awardedPoints, 0);
      expect(attempt.scorePoints).toBe(sum);
      expect(attempt.percent).toBe(Math.floor((attempt.scorePoints / attempt.maxPoints) * 100));
      expect(attempt.passed).toBe(attempt.percent >= course.quiz.passPercent);
    }

    // Certificate eligibility
    const completedLessonsByEnrollment = new Map<string, Set<string>>();
    for (const p of DEMO_LESSON_PROGRESS) {
      if (!p.completedAt) continue;
      const set = completedLessonsByEnrollment.get(p.enrollmentId) ?? new Set();
      set.add(p.lessonId);
      completedLessonsByEnrollment.set(p.enrollmentId, set);
    }
    const passedQuizzesByEnrollment = new Map<string, Set<string>>();
    for (const a of DEMO_QUIZ_ATTEMPTS) {
      if (!a.passed) continue;
      const set = passedQuizzesByEnrollment.get(a.enrollmentId) ?? new Set();
      set.add(a.quizId);
      passedQuizzesByEnrollment.set(a.enrollmentId, set);
    }

    for (const cert of DEMO_CERTIFICATES) {
      const enrollment = enrollmentById.get(cert.enrollmentId)!;
      const course = courseById.get(enrollment.courseId)!;
      const completed = completedLessonsByEnrollment.get(enrollment.id) ?? new Set();
      const passed = passedQuizzesByEnrollment.get(enrollment.id) ?? new Set();
      const requiredLessons = course.sections.flatMap((s) => s.lessons).filter((l) => l.required);
      expect(requiredLessons.every((l) => completed.has(l.id))).toBe(true);
      if (course.quiz.required) {
        expect(passed.has(course.quiz.id)).toBe(true);
      }
    }
  });
});
