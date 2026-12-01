import { DEMO_COURSES, type DemoCourseFixture } from './courses.js';
import { deterministicUuid } from './ids.js';
import { DEMO_STUDENTS } from './users.js';

export type DemoOrderStatus = 'PENDING' | 'PAID' | 'EXPIRED' | 'FAILED';
export type DemoFulfillmentStatus = 'PENDING' | 'PROCESSING' | 'DONE' | 'FAILED';

export type DemoOrderFixture = {
  id: string;
  userId: string;
  courseId: string;
  instructorId: string;
  amountCents: number;
  currency: 'USD';
  status: DemoOrderStatus;
  fulfillmentStatus: DemoFulfillmentStatus;
  checkoutSessionId: string | null;
  clientRequestId: string;
  createdAt: string;
  paidAt: string | null;
  stripePaymentIntentId: string | null;
  paymentId: string | null;
  earningId: string | null;
  fulfillmentTaskId: string | null;
};

export type DemoEnrollmentFixture = {
  id: string;
  userId: string;
  courseId: string;
  source: 'FREE' | 'PAID';
  billingOrderId: string | null;
  enrolledAt: string;
};

export type DemoLessonProgressFixture = {
  id: string;
  enrollmentId: string;
  lessonId: string;
  completedAt: string | null;
};

export type DemoQuizAnswerFixture = {
  id: string;
  attemptId: string;
  questionId: string;
  selectedOptionId: string;
  awardedPoints: number;
};

export type DemoQuizAttemptFixture = {
  id: string;
  quizId: string;
  enrollmentId: string;
  clientAttemptId: string;
  scorePoints: number;
  maxPoints: number;
  percent: number;
  passed: boolean;
  submittedAt: string;
  answers: ReadonlyArray<DemoQuizAnswerFixture>;
};

export type DemoCertificateFixture = {
  id: string;
  enrollmentId: string;
  verificationCode: string;
  studentName: string;
  courseTitle: string;
  issuedAt: string;
};

/**
 * Matches Billing service platform fee rounding: floor(gross * sharePercent / 100).
 */
export function calculateInstructorEarning(
  grossCents: number,
  instructorSharePercent: number,
): { grossCents: number; netCents: number; platformFeeCents: number } {
  const netCents = Math.floor((grossCents * instructorSharePercent) / 100);
  return {
    grossCents,
    netCents,
    platformFeeCents: grossCents - netCents,
  };
}

const publishedFreeCourses = DEMO_COURSES.filter(
  (course) => course.status === 'PUBLISHED' && course.priceCents === 0,
);
const publishedPaidCourses = DEMO_COURSES.filter(
  (course) => course.status === 'PUBLISHED' && course.priceCents > 0,
);

const studentById = new Map(DEMO_STUDENTS.map((student) => [student.id, student]));
const courseById = new Map(DEMO_COURSES.map((course) => [course.id, course]));

function utcIso(dayOfNov2026: number, hour: number, minute = 0): string {
  const date = new Date(Date.UTC(2026, 10, dayOfNov2026, hour, minute, 0));
  return date.toISOString();
}

function buildOrders(): ReadonlyArray<DemoOrderFixture> {
  const orders: DemoOrderFixture[] = [];

  // 24 PAID + DONE orders across the 6 paid published courses (4 per course)
  publishedPaidCourses.forEach((course, courseIdx) => {
    for (let slot = 0; slot < 4; slot += 1) {
      const student = DEMO_STUDENTS[courseIdx * 4 + slot]!;
      const orderNum = courseIdx * 4 + slot + 1;
      const orderId = deterministicUuid('order', `paid-${orderNum}`);
      const paymentId = deterministicUuid('payment', `paid-${orderNum}`);
      const earningId = deterministicUuid('earning', `paid-${orderNum}`);
      const fulfillmentTaskId = deterministicUuid('fulfillment-task', `paid-${orderNum}`);
      const createdAt = utcIso(1 + ((orderNum * 2) % 27), 9 + (slot * 2), 15);
      const paidAt = utcIso(1 + ((orderNum * 2) % 27), 9 + (slot * 2), 17);
      const compactId = orderId.replace(/-/g, '').slice(0, 24);
      const compactPaymentId = paymentId.replace(/-/g, '').slice(0, 24);

      orders.push({
        id: orderId,
        userId: student.id,
        courseId: course.id,
        instructorId: course.instructorId,
        amountCents: course.priceCents,
        currency: 'USD',
        status: 'PAID',
        fulfillmentStatus: 'DONE',
        checkoutSessionId: `cs_demo_${compactId}`,
        clientRequestId: deterministicUuid('checkout-req', `paid-${orderNum}`),
        createdAt,
        paidAt,
        stripePaymentIntentId: `pi_demo_${compactPaymentId}`,
        paymentId,
        earningId,
        fulfillmentTaskId,
      });
    }
  });

  // 2 PENDING orders (distinct student/course pairs with no active or paid order)
  const pendingPairs: ReadonlyArray<[number, number, number]> = [
    [24, 0, 28],
    [25, 1, 28],
  ];
  pendingPairs.forEach(([studentIdx, paidCourseIdx, day], idx) => {
    const student = DEMO_STUDENTS[studentIdx]!;
    const course = publishedPaidCourses[paidCourseIdx]!;
    const orderId = deterministicUuid('order', `pending-${idx + 1}`);
    orders.push({
      id: orderId,
      userId: student.id,
      courseId: course.id,
      instructorId: course.instructorId,
      amountCents: course.priceCents,
      currency: 'USD',
      status: 'PENDING',
      fulfillmentStatus: 'PENDING',
      checkoutSessionId: `cs_demo_${orderId.replace(/-/g, '').slice(0, 24)}`,
      clientRequestId: deterministicUuid('checkout-req', `pending-${idx + 1}`),
      createdAt: utcIso(day, 14 + idx, 10),
      paidAt: null,
      stripePaymentIntentId: null,
      paymentId: null,
      earningId: null,
      fulfillmentTaskId: null,
    });
  });

  // 2 EXPIRED orders
  const expiredPairs: ReadonlyArray<[number, number, number]> = [
    [26, 2, 22],
    [27, 3, 24],
  ];
  expiredPairs.forEach(([studentIdx, paidCourseIdx, day], idx) => {
    const student = DEMO_STUDENTS[studentIdx]!;
    const course = publishedPaidCourses[paidCourseIdx]!;
    const orderId = deterministicUuid('order', `expired-${idx + 1}`);
    orders.push({
      id: orderId,
      userId: student.id,
      courseId: course.id,
      instructorId: course.instructorId,
      amountCents: course.priceCents,
      currency: 'USD',
      status: 'EXPIRED',
      fulfillmentStatus: 'FAILED',
      checkoutSessionId: `cs_demo_${orderId.replace(/-/g, '').slice(0, 24)}`,
      clientRequestId: deterministicUuid('checkout-req', `expired-${idx + 1}`),
      createdAt: utcIso(day, 11 + idx, 30),
      paidAt: null,
      stripePaymentIntentId: null,
      paymentId: null,
      earningId: null,
      fulfillmentTaskId: null,
    });
  });

  // 2 FAILED orders
  const failedPairs: ReadonlyArray<[number, number, number]> = [
    [28, 4, 25],
    [29, 5, 26],
  ];
  failedPairs.forEach(([studentIdx, paidCourseIdx, day], idx) => {
    const student = DEMO_STUDENTS[studentIdx]!;
    const course = publishedPaidCourses[paidCourseIdx]!;
    const orderId = deterministicUuid('order', `failed-${idx + 1}`);
    orders.push({
      id: orderId,
      userId: student.id,
      courseId: course.id,
      instructorId: course.instructorId,
      amountCents: course.priceCents,
      currency: 'USD',
      status: 'FAILED',
      fulfillmentStatus: 'FAILED',
      checkoutSessionId: idx === 0 ? `cs_demo_${orderId.replace(/-/g, '').slice(0, 24)}` : null,
      clientRequestId: deterministicUuid('checkout-req', `failed-${idx + 1}`),
      createdAt: utcIso(day, 16 + idx, 45),
      paidAt: null,
      stripePaymentIntentId: null,
      paymentId: null,
      earningId: null,
      fulfillmentTaskId: null,
    });
  });

  return orders;
}

export const DEMO_ORDERS: ReadonlyArray<DemoOrderFixture> = buildOrders();

function buildEnrollments(): ReadonlyArray<DemoEnrollmentFixture> {
  const enrollments: DemoEnrollmentFixture[] = [];

  // 36 FREE enrollments across 3 free published courses (12 each)
  const freeStudentAllocations: ReadonlyArray<ReadonlyArray<number>> = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21],
    [20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 0, 1],
  ];
  publishedFreeCourses.forEach((course, cIdx) => {
    const studentIndices = freeStudentAllocations[cIdx]!;
    studentIndices.forEach((studentIdx, slot) => {
      const student = DEMO_STUDENTS[studentIdx]!;
      enrollments.push({
        id: deterministicUuid('enrollment', `free-${course.id}-${student.id}`),
        userId: student.id,
        courseId: course.id,
        source: 'FREE',
        billingOrderId: null,
        enrolledAt: utcIso(2 + ((cIdx * 5 + slot) % 20), 10, 5 + slot),
      });
    });
  });

  // 24 PAID enrollments linked 1-to-1 to the 24 PAID+DONE orders
  for (const order of DEMO_ORDERS) {
    if (order.status !== 'PAID') continue;
    const paidDate = new Date(order.paidAt ?? order.createdAt);
    paidDate.setUTCMinutes(paidDate.getUTCMinutes() + 1);
    enrollments.push({
      id: deterministicUuid('enrollment', `paid-${order.id}`),
      userId: order.userId,
      courseId: order.courseId,
      source: 'PAID',
      billingOrderId: order.id,
      enrolledAt: paidDate.toISOString(),
    });
  }

  return enrollments;
}

export const DEMO_ENROLLMENTS: ReadonlyArray<DemoEnrollmentFixture> = buildEnrollments();

function buildAttempt(
  enrollment: DemoEnrollmentFixture,
  course: DemoCourseFixture,
  attemptKey: string,
  correctCount: number,
  submittedAt: string,
): DemoQuizAttemptFixture {
  const attemptId = deterministicUuid('quiz-attempt', `${enrollment.id}-${attemptKey}`);
  const clientAttemptId = deterministicUuid('client-attempt', `${enrollment.id}-${attemptKey}`);
  const quiz = course.quiz;
  let scorePoints = 0;
  let maxPoints = 0;
  const answers: DemoQuizAnswerFixture[] = quiz.questions.map((question, idx) => {
    const pickCorrect = idx < correctCount;
    const chosen = pickCorrect
      ? question.options.find((opt) => opt.isCorrect)!
      : question.options.find((opt) => !opt.isCorrect)!;
    const awardedPoints = chosen.isCorrect ? question.points : 0;
    scorePoints += awardedPoints;
    maxPoints += question.points;
    return {
      id: deterministicUuid('quiz-answer', `${attemptId}-${question.id}`),
      attemptId,
      questionId: question.id,
      selectedOptionId: chosen.id,
      awardedPoints,
    };
  });
  const percent = Math.floor((scorePoints / maxPoints) * 100);
  return {
    id: attemptId,
    quizId: quiz.id,
    enrollmentId: enrollment.id,
    clientAttemptId,
    scorePoints,
    maxPoints,
    percent,
    passed: percent >= quiz.passPercent,
    submittedAt,
    answers,
  };
}

const CERTIFIED_ENROLLMENT_INDICES = new Set([0, 1, 12, 13, 24, 36, 40, 44, 48, 52]);
const RETRY_BEFORE_PASS_INDICES = new Set([1, 36, 48]);
const PARTIAL_PASSED_INDICES = new Set([2, 14, 25, 37, 45]);
const PARTIAL_FAILED_INDICES = new Set([3, 15, 26, 38, 49]);

function buildLearningArtifacts(): {
  lessonProgress: ReadonlyArray<DemoLessonProgressFixture>;
  quizAttempts: ReadonlyArray<DemoQuizAttemptFixture>;
  certificates: ReadonlyArray<DemoCertificateFixture>;
} {
  const lessonProgress: DemoLessonProgressFixture[] = [];
  const quizAttempts: DemoQuizAttemptFixture[] = [];
  const certificates: DemoCertificateFixture[] = [];

  let certCounter = 0;

  DEMO_ENROLLMENTS.forEach((enrollment, eIdx) => {
    const course = courseById.get(enrollment.courseId)!;
    const student = studentById.get(enrollment.userId)!;
    const lessons = course.sections.flatMap((section) => section.lessons);
    const enrolledTime = new Date(enrollment.enrolledAt).getTime();

    if (CERTIFIED_ENROLLMENT_INDICES.has(eIdx)) {
      lessons.forEach((lesson, lIdx) => {
        lessonProgress.push({
          id: deterministicUuid('lesson-progress', `${enrollment.id}-${lesson.id}`),
          enrollmentId: enrollment.id,
          lessonId: lesson.id,
          completedAt: new Date(enrolledTime + (lIdx + 1) * 3_600_000).toISOString(),
        });
      });

      if (RETRY_BEFORE_PASS_INDICES.has(eIdx)) {
        quizAttempts.push(
          buildAttempt(
            enrollment,
            course,
            'retry-fail',
            5,
            new Date(enrolledTime + 10 * 3_600_000).toISOString(),
          ),
        );
      }

      const passCorrectCount = course.quiz.passPercent >= 80 ? 9 : 8 + (eIdx % 3);
      const passedAttempt = buildAttempt(
        enrollment,
        course,
        'pass',
        Math.min(10, passCorrectCount),
        new Date(enrolledTime + 12 * 3_600_000).toISOString(),
      );
      quizAttempts.push(passedAttempt);

      certCounter += 1;
      const verificationCode = `LRXDEMO2026${String(certCounter).padStart(4, '0')}`;
      certificates.push({
        id: deterministicUuid('certificate', enrollment.id),
        enrollmentId: enrollment.id,
        verificationCode,
        studentName: student.name,
        courseTitle: course.title,
        issuedAt: new Date(enrolledTime + 13 * 3_600_000).toISOString(),
      });
      return;
    }

    // Partial progress (30 enrollments): index 2..39 excluding certified ones
    if (eIdx < 40) {
      const completedCount = 2 + (eIdx % 6); // 2..7 out of 9
      lessons.slice(0, completedCount).forEach((lesson, lIdx) => {
        lessonProgress.push({
          id: deterministicUuid('lesson-progress', `${enrollment.id}-${lesson.id}`),
          enrollmentId: enrollment.id,
          lessonId: lesson.id,
          completedAt: new Date(enrolledTime + (lIdx + 1) * 3_600_000).toISOString(),
        });
      });
      if (eIdx % 5 === 0 && completedCount < lessons.length) {
        const nextLesson = lessons[completedCount]!;
        lessonProgress.push({
          id: deterministicUuid('lesson-progress', `${enrollment.id}-${nextLesson.id}`),
          enrollmentId: enrollment.id,
          lessonId: nextLesson.id,
          completedAt: null,
        });
      }
      if (PARTIAL_PASSED_INDICES.has(eIdx)) {
        quizAttempts.push(
          buildAttempt(
            enrollment,
            course,
            'partial-pass',
            9,
            new Date(enrolledTime + 8 * 3_600_000).toISOString(),
          ),
        );
      } else if (PARTIAL_FAILED_INDICES.has(eIdx)) {
        quizAttempts.push(
          buildAttempt(
            enrollment,
            course,
            'partial-fail',
            4 + (eIdx % 2) * 2,
            new Date(enrolledTime + 8 * 3_600_000).toISOString(),
          ),
        );
      }
      return;
    }

    // Remaining enrollments (40..59 excluding certified ones): 0 or 1 lesson completed
    if (eIdx % 2 === 0) {
      const firstLesson = lessons[0]!;
      lessonProgress.push({
        id: deterministicUuid('lesson-progress', `${enrollment.id}-${firstLesson.id}`),
        enrollmentId: enrollment.id,
        lessonId: firstLesson.id,
        completedAt: new Date(enrolledTime + 3_600_000).toISOString(),
      });
    }
    if (PARTIAL_PASSED_INDICES.has(eIdx)) {
      quizAttempts.push(
        buildAttempt(
          enrollment,
          course,
          'partial-pass',
          9,
          new Date(enrolledTime + 4 * 3_600_000).toISOString(),
        ),
      );
    } else if (PARTIAL_FAILED_INDICES.has(eIdx)) {
      quizAttempts.push(
        buildAttempt(
          enrollment,
          course,
          'partial-fail',
          5,
          new Date(enrolledTime + 4 * 3_600_000).toISOString(),
        ),
      );
    }
  });

  return { lessonProgress, quizAttempts, certificates };
}

const learningArtifacts = buildLearningArtifacts();

export const DEMO_LESSON_PROGRESS: ReadonlyArray<DemoLessonProgressFixture> =
  learningArtifacts.lessonProgress;
export const DEMO_QUIZ_ATTEMPTS: ReadonlyArray<DemoQuizAttemptFixture> =
  learningArtifacts.quizAttempts;
export const DEMO_CERTIFICATES: ReadonlyArray<DemoCertificateFixture> =
  learningArtifacts.certificates;
