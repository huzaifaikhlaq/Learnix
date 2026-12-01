import 'dotenv/config';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  assertDemoSeedSafe,
  assertDemoVerifySafe,
  DEMO_CERTIFICATES,
  DEMO_COURSES,
  DEMO_ENROLLMENTS,
  DEMO_LESSON_PROGRESS,
  DEMO_LIVE_CLASSES,
  DEMO_QUIZ_ATTEMPTS,
  parseSeedCliFlags,
  type SeedCliFlags,
} from '@learnix/demo-fixtures';
import { PrismaClient } from '../generated/client/index.js';

async function verifyCore(prisma: PrismaClient) {
  assertDemoVerifySafe('core');
  const courseIds = DEMO_COURSES.map((c) => c.id);
  const sectionIds = DEMO_COURSES.flatMap((c) => c.sections.map((s) => s.id));
  const lessonIds = DEMO_COURSES.flatMap((c) =>
    c.sections.flatMap((s) => s.lessons.map((l) => l.id)),
  );
  const quizIds = DEMO_COURSES.map((c) => c.quiz.id);
  const questionIds = DEMO_COURSES.flatMap((c) => c.quiz.questions.map((q) => q.id));
  const optionIds = DEMO_COURSES.flatMap((c) =>
    c.quiz.questions.flatMap((q) => q.options.map((o) => o.id)),
  );
  const liveClassIds = DEMO_LIVE_CLASSES.map((lc) => lc.id);
  const enrollmentIds = DEMO_ENROLLMENTS.map((e) => e.id);
  const attemptIds = DEMO_QUIZ_ATTEMPTS.map((a) => a.id);
  const certificateIds = DEMO_CERTIFICATES.map((cert) => cert.id);

  const [
    courses,
    sections,
    lessons,
    quizzes,
    questions,
    options,
    liveClasses,
    enrollments,
    lessonProgressCount,
    attempts,
    certificates,
  ] = await Promise.all([
    prisma.course.findMany({
      where: { id: { in: courseIds } },
      select: { id: true, instructorId: true, status: true, priceCents: true, title: true },
    }),
    prisma.section.count({ where: { id: { in: sectionIds } } }),
    prisma.lesson.findMany({
      where: { id: { in: lessonIds } },
      select: { id: true, kind: true, mediaAssetId: true, required: true, section: { select: { courseId: true } } },
    }),
    prisma.quiz.findMany({
      where: { id: { in: quizIds } },
      select: { id: true, courseId: true, passPercent: true, required: true },
    }),
    prisma.question.count({ where: { id: { in: questionIds } } }),
    prisma.option.count({ where: { id: { in: optionIds } } }),
    prisma.liveClass.findMany({
      where: { id: { in: liveClassIds } },
      select: { id: true, courseId: true, status: true, startsAt: true, endsAt: true },
    }),
    prisma.enrollment.findMany({
      where: { id: { in: enrollmentIds } },
      select: {
        id: true,
        userId: true,
        courseId: true,
        source: true,
        billingOrderId: true,
        progress: { select: { lessonId: true, completedAt: true } },
        quizAttempts: { select: { quizId: true, passed: true } },
      },
    }),
    prisma.lessonProgress.count({ where: { enrollmentId: { in: enrollmentIds } } }),
    prisma.quizAttempt.findMany({
      where: { id: { in: attemptIds } },
      include: {
        quiz: { select: { passPercent: true } },
        answers: {
          include: {
            question: { select: { points: true } },
            selectedOption: { select: { isCorrect: true, questionId: true } },
          },
        },
      },
    }),
    prisma.certificate.findMany({
      where: { id: { in: certificateIds } },
      select: { id: true, enrollmentId: true, verificationCode: true, studentName: true, courseTitle: true },
    }),
  ]);

  return {
    service: 'core' as const,
    counts: {
      courses: courses.length,
      sections,
      lessons: lessons.length,
      quizzes: quizzes.length,
      questions,
      options,
      liveClasses: liveClasses.length,
      enrollments: enrollments.length,
      lessonProgress: lessonProgressCount,
      quizAttempts: attempts.length,
      certificates: certificates.length,
    },
    courses,
    lessons: lessons.map((l) => ({
      id: l.id,
      courseId: l.section.courseId,
      kind: l.kind,
      mediaAssetId: l.mediaAssetId,
      required: l.required,
    })),
    quizzes,
    liveClasses: liveClasses.map((lc) => ({
      ...lc,
      startsAt: lc.startsAt.toISOString(),
      endsAt: lc.endsAt.toISOString(),
    })),
    enrollments,
    attempts: attempts.map((attempt) => ({
      id: attempt.id,
      quizId: attempt.quizId,
      enrollmentId: attempt.enrollmentId,
      scorePoints: attempt.scorePoints,
      maxPoints: attempt.maxPoints,
      percent: attempt.percent,
      passed: attempt.passed,
      passPercent: attempt.quiz.passPercent,
      answers: attempt.answers.map((ans) => ({
        questionId: ans.questionId,
        awardedPoints: ans.awardedPoints,
        questionPoints: ans.question.points,
        selectedOptionIsCorrect: ans.selectedOption.isCorrect,
        selectedOptionQuestionId: ans.selectedOption.questionId,
      })),
    })),
    certificates,
  };
}

async function seedCatalog(prisma: PrismaClient, dryRun: boolean) {
  const [existingCourses, existingSections, existingLessons, existingQuizzes, existingLiveClasses] =
    await Promise.all([
      prisma.course.findMany({
        where: { id: { in: DEMO_COURSES.map((c) => c.id) } },
        select: { id: true },
      }),
      prisma.section.findMany({
        where: { id: { in: DEMO_COURSES.flatMap((c) => c.sections.map((s) => s.id)) } },
        select: { id: true },
      }),
      prisma.lesson.findMany({
        where: {
          id: {
            in: DEMO_COURSES.flatMap((c) =>
              c.sections.flatMap((s) => s.lessons.map((l) => l.id)),
            ),
          },
        },
        select: { id: true },
      }),
      prisma.quiz.findMany({
        where: { id: { in: DEMO_COURSES.map((c) => c.quiz.id) } },
        select: { id: true },
      }),
      prisma.liveClass.findMany({
        where: { id: { in: DEMO_LIVE_CLASSES.map((lc) => lc.id) } },
        select: { id: true },
      }),
    ]);

  const existingCourseIds = new Set(existingCourses.map((c) => c.id));
  const existingSectionIds = new Set(existingSections.map((s) => s.id));
  const existingLessonIds = new Set(existingLessons.map((l) => l.id));
  const existingQuizIds = new Set(existingQuizzes.map((q) => q.id));
  const existingLiveClassIds = new Set(existingLiveClasses.map((lc) => lc.id));

  if (dryRun) {
    const totalLessons = DEMO_COURSES.reduce(
      (sum, c) => sum + c.sections.reduce((sSum, s) => sSum + s.lessons.length, 0),
      0,
    );
    const totalSections = DEMO_COURSES.reduce((sum, c) => sum + c.sections.length, 0);
    console.log(
      `[core:catalog][dry-run] coursesToCreate=${DEMO_COURSES.length - existingCourseIds.size}, sectionsToCreate=${totalSections - existingSectionIds.size}, lessonsToCreate=${totalLessons - existingLessonIds.size}, quizzesToCreate=${DEMO_COURSES.length - existingQuizIds.size}, liveClassesToCreate=${DEMO_LIVE_CLASSES.length - existingLiveClassIds.size}`,
    );
    return;
  }

  let createdCourses = 0;
  let createdSections = 0;
  let createdLessons = 0;
  let createdQuizzes = 0;
  let createdLiveClasses = 0;

  await prisma.$transaction(async (tx) => {
    for (const course of DEMO_COURSES) {
      if (!existingCourseIds.has(course.id)) {
        await tx.course.create({
          data: {
            id: course.id,
            instructorId: course.instructorId,
            title: course.title,
            slug: course.slug,
            description: course.description,
            thumbnailUrl: course.thumbnailUrl,
            priceCents: course.priceCents,
            currency: course.currency,
            status: course.status,
          },
        });
        createdCourses += 1;
      }

      for (const section of course.sections) {
        if (!existingSectionIds.has(section.id)) {
          await tx.section.create({
            data: {
              id: section.id,
              courseId: course.id,
              title: section.title,
              position: section.position,
            },
          });
          createdSections += 1;
        }

        for (const lesson of section.lessons) {
          if (!existingLessonIds.has(lesson.id)) {
            await tx.lesson.create({
              data: {
                id: lesson.id,
                sectionId: section.id,
                title: lesson.title,
                position: lesson.position,
                kind: lesson.kind,
                body: lesson.body,
                mediaAssetId: null,
                required: lesson.required,
              },
            });
            createdLessons += 1;
          }
        }
      }

      if (!existingQuizIds.has(course.quiz.id)) {
        await tx.quiz.create({
          data: {
            id: course.quiz.id,
            courseId: course.id,
            title: course.quiz.title,
            passPercent: course.quiz.passPercent,
            required: course.quiz.required,
            questions: {
              create: course.quiz.questions.map((question) => ({
                id: question.id,
                text: question.text,
                position: question.position,
                points: question.points,
                options: {
                  create: question.options.map((opt) => ({
                    id: opt.id,
                    text: opt.text,
                    isCorrect: opt.isCorrect,
                  })),
                },
              })),
            },
          },
        });
        createdQuizzes += 1;
      }
    }

    for (const liveClass of DEMO_LIVE_CLASSES) {
      if (!existingLiveClassIds.has(liveClass.id)) {
        await tx.liveClass.create({
          data: {
            id: liveClass.id,
            courseId: liveClass.courseId,
            title: liveClass.title,
            startsAt: new Date(liveClass.startsAt),
            endsAt: new Date(liveClass.endsAt),
            roomName: liveClass.roomName,
            status: liveClass.status,
          },
        });
        createdLiveClasses += 1;
      }
    }
  });

  console.log(
    `[core:catalog] Seed complete: courses=${createdCourses}, sections=${createdSections}, lessons=${createdLessons}, quizzes=${createdQuizzes}, liveClasses=${createdLiveClasses}`,
  );
}

async function seedEnrollmentsAndProgress(prisma: PrismaClient, dryRun: boolean) {
  const allLessons = DEMO_COURSES.flatMap((c) => c.sections.flatMap((s) => s.lessons));
  const videoLessonsWithAssets = allLessons.filter((l) => l.mediaAssetId !== null);

  const [
    existingLessons,
    existingEnrollments,
    existingProgress,
    existingAttempts,
    existingCertificates,
  ] = await Promise.all([
    prisma.lesson.findMany({
      where: { id: { in: videoLessonsWithAssets.map((l) => l.id) } },
      select: { id: true, mediaAssetId: true },
    }),
    prisma.enrollment.findMany({
      where: { id: { in: DEMO_ENROLLMENTS.map((e) => e.id) } },
      select: { id: true },
    }),
    prisma.lessonProgress.findMany({
      where: { id: { in: DEMO_LESSON_PROGRESS.map((p) => p.id) } },
      select: { id: true },
    }),
    prisma.quizAttempt.findMany({
      where: { id: { in: DEMO_QUIZ_ATTEMPTS.map((a) => a.id) } },
      select: { id: true },
    }),
    prisma.certificate.findMany({
      where: { id: { in: DEMO_CERTIFICATES.map((cert) => cert.id) } },
      select: { id: true },
    }),
  ]);

  const lessonMediaMap = new Map(existingLessons.map((l) => [l.id, l.mediaAssetId]));
  const existingEnrollmentIds = new Set(existingEnrollments.map((e) => e.id));
  const existingProgressIds = new Set(existingProgress.map((p) => p.id));
  const existingAttemptIds = new Set(existingAttempts.map((a) => a.id));
  const existingCertificateIds = new Set(existingCertificates.map((c) => c.id));

  const lessonsNeedingAssetAttach = videoLessonsWithAssets.filter(
    (lesson) => lessonMediaMap.has(lesson.id) && lessonMediaMap.get(lesson.id) === null,
  );

  if (dryRun) {
    console.log(
      `[core:enrollments][dry-run] mediaAttachments=${lessonsNeedingAssetAttach.length}, enrollmentsToCreate=${DEMO_ENROLLMENTS.length - existingEnrollmentIds.size}, progressToCreate=${DEMO_LESSON_PROGRESS.length - existingProgressIds.size}, attemptsToCreate=${DEMO_QUIZ_ATTEMPTS.length - existingAttemptIds.size}, certificatesToCreate=${DEMO_CERTIFICATES.length - existingCertificateIds.size}`,
    );
    return;
  }

  let attachedAssets = 0;
  let createdEnrollments = 0;
  let createdProgress = 0;
  let createdAttempts = 0;
  let createdCertificates = 0;

  await prisma.$transaction(async (tx) => {
    for (const lesson of lessonsNeedingAssetAttach) {
      await tx.lesson.updateMany({
        where: { id: lesson.id, mediaAssetId: null },
        data: { mediaAssetId: lesson.mediaAssetId },
      });
      attachedAssets += 1;
    }

    for (const enrollment of DEMO_ENROLLMENTS) {
      if (existingEnrollmentIds.has(enrollment.id)) continue;
      const byPair = await tx.enrollment.findUnique({
        where: { userId_courseId: { userId: enrollment.userId, courseId: enrollment.courseId } },
        select: { id: true },
      });
      if (byPair) continue;
      await tx.enrollment.create({
        data: {
          id: enrollment.id,
          userId: enrollment.userId,
          courseId: enrollment.courseId,
          source: enrollment.source,
          billingOrderId: enrollment.billingOrderId,
          enrolledAt: new Date(enrollment.enrolledAt),
        },
      });
      createdEnrollments += 1;
    }

    for (const progress of DEMO_LESSON_PROGRESS) {
      if (existingProgressIds.has(progress.id)) continue;
      const byKey = await tx.lessonProgress.findUnique({
        where: {
          enrollmentId_lessonId: {
            enrollmentId: progress.enrollmentId,
            lessonId: progress.lessonId,
          },
        },
        select: { id: true },
      });
      if (byKey) continue;
      await tx.lessonProgress.create({
        data: {
          id: progress.id,
          enrollmentId: progress.enrollmentId,
          lessonId: progress.lessonId,
          completedAt: progress.completedAt ? new Date(progress.completedAt) : null,
        },
      });
      createdProgress += 1;
    }

    for (const attempt of DEMO_QUIZ_ATTEMPTS) {
      if (existingAttemptIds.has(attempt.id)) continue;
      const byKey = await tx.quizAttempt.findUnique({
        where: {
          enrollmentId_quizId_clientAttemptId: {
            enrollmentId: attempt.enrollmentId,
            quizId: attempt.quizId,
            clientAttemptId: attempt.clientAttemptId,
          },
        },
        select: { id: true },
      });
      if (byKey) continue;
      await tx.quizAttempt.create({
        data: {
          id: attempt.id,
          quizId: attempt.quizId,
          enrollmentId: attempt.enrollmentId,
          clientAttemptId: attempt.clientAttemptId,
          scorePoints: attempt.scorePoints,
          maxPoints: attempt.maxPoints,
          percent: attempt.percent,
          passed: attempt.passed,
          submittedAt: new Date(attempt.submittedAt),
          answers: {
            create: attempt.answers.map((ans) => ({
              id: ans.id,
              questionId: ans.questionId,
              selectedOptionId: ans.selectedOptionId,
              awardedPoints: ans.awardedPoints,
            })),
          },
        },
      });
      createdAttempts += 1;
    }

    for (const certificate of DEMO_CERTIFICATES) {
      if (existingCertificateIds.has(certificate.id)) continue;
      const existingForEnrollment = await tx.certificate.findUnique({
        where: { enrollmentId: certificate.enrollmentId },
        select: { id: true },
      });
      if (existingForEnrollment) continue;

      // Enforce certificate eligibility invariants from persisted progress and attempts
      const enrollment = await tx.enrollment.findUnique({
        where: { id: certificate.enrollmentId },
        include: {
          course: {
            include: {
              sections: { include: { lessons: true } },
              quizzes: true,
            },
          },
          progress: { where: { completedAt: { not: null } }, select: { lessonId: true } },
          quizAttempts: { where: { passed: true }, select: { quizId: true } },
        },
      });
      if (!enrollment) {
        throw new Error(`Cannot issue certificate: enrollment ${certificate.enrollmentId} missing.`);
      }
      const completedLessonSet = new Set(enrollment.progress.map((p) => p.lessonId));
      const requiredLessons = enrollment.course.sections
        .flatMap((s) => s.lessons)
        .filter((l) => l.required);
      const passedQuizSet = new Set(enrollment.quizAttempts.map((a) => a.quizId));
      const requiredQuizzes = enrollment.course.quizzes.filter((q) => q.required);

      const eligible =
        requiredLessons.every((l) => completedLessonSet.has(l.id)) &&
        requiredQuizzes.every((q) => passedQuizSet.has(q.id));
      if (!eligible) {
        throw new Error(
          `Enrollment ${certificate.enrollmentId} does not satisfy certificate completion requirements.`,
        );
      }

      await tx.certificate.create({
        data: {
          id: certificate.id,
          enrollmentId: certificate.enrollmentId,
          verificationCode: certificate.verificationCode,
          studentName: certificate.studentName,
          courseTitle: certificate.courseTitle,
          issuedAt: new Date(certificate.issuedAt),
        },
      });
      createdCertificates += 1;
    }
  });

  console.log(
    `[core:enrollments] Seed complete: mediaAttached=${attachedAssets}, enrollments=${createdEnrollments}, progress=${createdProgress}, attempts=${createdAttempts}, certificates=${createdCertificates}`,
  );
}

export async function runCoreDemoSeed(
  prisma: PrismaClient,
  flags: SeedCliFlags,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  if (flags.verify) {
    const report = await verifyCore(prisma);
    console.log(JSON.stringify(report));
    return;
  }

  assertDemoSeedSafe('core', env);

  if (flags.phase === 'catalog' || flags.phase === 'all') {
    await seedCatalog(prisma, flags.dryRun);
  }
  if (flags.phase === 'enrollments' || flags.phase === 'all') {
    await seedEnrollmentsAndProgress(prisma, flags.dryRun);
  }
}

async function main(): Promise<void> {
  const flags = parseSeedCliFlags();
  const prisma = new PrismaClient();
  try {
    await runCoreDemoSeed(prisma, flags);
  } finally {
    await prisma.$disconnect();
  }
}

const isCliEntry =
  Boolean(process.argv[1]) && pathToFileURL(resolve(process.argv[1]!)).href === import.meta.url;

if (isCliEntry) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Core demo seed failed.');
    process.exitCode = 1;
  });
}
