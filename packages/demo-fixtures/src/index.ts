import {
  DEMO_COURSES,
  DEMO_LIVE_CLASSES,
  DEMO_MEDIA_ASSETS,
} from './courses.js';
import {
  DEMO_CERTIFICATES,
  DEMO_ENROLLMENTS,
  DEMO_LESSON_PROGRESS,
  DEMO_ORDERS,
  DEMO_QUIZ_ATTEMPTS,
} from './enrollments-billing.js';
import { DEMO_INSTRUCTORS, DEMO_STUDENTS } from './users.js';

export * from './ids.js';
export * from './safety.js';
export * from './users.js';
export * from './courses.js';
export * from './enrollments-billing.js';

export const EXPECTED_DEMO_COUNTS = {
  admins: 1,
  instructors: DEMO_INSTRUCTORS.length,
  students: DEMO_STUDENTS.length,
  courses: DEMO_COURSES.length,
  sections: DEMO_COURSES.reduce((sum, course) => sum + course.sections.length, 0),
  lessons: DEMO_COURSES.reduce(
    (sum, course) =>
      sum + course.sections.reduce((secSum, sec) => secSum + sec.lessons.length, 0),
    0,
  ),
  quizzes: DEMO_COURSES.length,
  questions: DEMO_COURSES.reduce((sum, course) => sum + course.quiz.questions.length, 0),
  options: DEMO_COURSES.reduce(
    (sum, course) =>
      sum +
      course.quiz.questions.reduce((qSum, question) => qSum + question.options.length, 0),
    0,
  ),
  liveClasses: DEMO_LIVE_CLASSES.length,
  mediaAssets: DEMO_MEDIA_ASSETS.length,
  readyMediaAssets: DEMO_MEDIA_ASSETS.filter((asset) => asset.status === 'READY').length,
  orders: DEMO_ORDERS.length,
  paidOrders: DEMO_ORDERS.filter((order) => order.status === 'PAID').length,
  payments: DEMO_ORDERS.filter((order) => order.status === 'PAID').length,
  earnings: DEMO_ORDERS.filter((order) => order.status === 'PAID').length,
  fulfillmentTasks: DEMO_ORDERS.filter((order) => order.status === 'PAID').length,
  enrollments: DEMO_ENROLLMENTS.length,
  lessonProgress: DEMO_LESSON_PROGRESS.length,
  quizAttempts: DEMO_QUIZ_ATTEMPTS.length,
  passedQuizAttempts: DEMO_QUIZ_ATTEMPTS.filter((attempt) => attempt.passed).length,
  failedQuizAttempts: DEMO_QUIZ_ATTEMPTS.filter((attempt) => !attempt.passed).length,
  certificates: DEMO_CERTIFICATES.length,
} as const;
