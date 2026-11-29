export {
  AdminUserPatchSchema,
  AssetSchema,
  AssetStatusSchema,
  CertificateSchema,
  CourseDetailSchema,
  CourseSchema,
  CourseStatusSchema,
  EnrollmentSchema,
  ErrorBodySchema,
  ErrorEnvelopeSchema,
  LessonKindSchema,
  LessonSchema,
  LiveClassSchema,
  LoginInputSchema,
  OrderSchema,
  QuizAuthorSchema,
  QuizOptionAuthorSchema,
  QuizOptionStudentSchema,
  QuizQuestionAuthorSchema,
  QuizQuestionStudentSchema,
  QuizStudentSchema,
  QuizSummarySchema,
  RegisterInputSchema,
  RoleSchema,
  SectionSchema,
  UserSchema,
  type AdminUserPatch,
  type Asset,
  type Certificate,
  type Course,
  type CourseDetail,
  type Enrollment,
  type LiveClass,
  type LoginInput,
  type Order,
  type RegisterInput,
  type TokenEnvelope,
  type User,
} from '@learnix/contracts';

import type { z } from 'zod';
import type {
  CourseDetailSchema,
  EnrollmentSchema,
  LessonSchema,
  QuizAuthorSchema,
  QuizStudentSchema,
  QuizSummarySchema,
  SectionSchema,
} from '@learnix/contracts';

export type Lesson = z.infer<typeof LessonSchema>;
export type Section = z.infer<typeof SectionSchema>;
export type QuizSummary = z.infer<typeof QuizSummarySchema>;
export type QuizStudent = z.infer<typeof QuizStudentSchema>;
export type QuizAuthor = z.infer<typeof QuizAuthorSchema>;

export type Paginated<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
};

export type ApiErrorBody = {
  code: string;
  message: string;
  details?: unknown;
  requestId: string;
};

export type LearningState = {
  course: z.infer<typeof CourseDetailSchema>;
  enrollment: z.infer<typeof EnrollmentSchema> | null;
  quizzes: QuizSummary[];
  completedLessonIds: string[];
};

export type QuizAttemptResult = {
  id: string;
  scorePoints: number;
  maxPoints: number;
  percent: number;
  passed: boolean;
  submittedAt: string;
};

export type QuizWriteInput = {
  title: string;
  passPercent?: number;
  required?: boolean;
  questions: Array<{
    text: string;
    position: number;
    points: number;
    options: Array<{
      text: string;
      isCorrect: boolean;
    }>;
  }>;
};

export type QuizAttemptInput = {
  clientAttemptId: string;
  answers: Array<{
    questionId: string;
    optionId: string;
  }>;
};

export type CourseCreateInput = {
  title: string;
  description: string;
  priceCents: number;
  thumbnailUrl?: string | null;
};

export type CoursePatchInput = Partial<CourseCreateInput>;

export type SectionCreateInput = {
  title: string;
  position: number;
};

export type SectionPatchInput = Partial<SectionCreateInput>;

export type LessonCreateInput = {
  title: string;
  position: number;
  kind: 'VIDEO' | 'TEXT';
  body?: string;
  required?: boolean;
};

export type LessonPatchInput = {
  title?: string;
  position?: number;
  body?: string;
  required?: boolean;
  mediaAssetId?: string;
};

export type LiveClassCreateInput = {
  title: string;
  startsAt: string;
  endsAt: string;
};

export type LiveClassTokenResponse = {
  serverUrl: string;
  token: string;
  expiresAt: string;
};

export type CertificateVerification = {
  valid: true;
  courseTitle: string;
  issuedAt: string;
};

export type MediaUploadResponse = {
  asset: {
    id: string;
    lessonId: string;
    courseId: string;
    status: 'AWAITING_UPLOAD' | 'QUEUED' | 'PROCESSING' | 'READY' | 'FAILED';
    mimeType: string;
    sizeBytes: number;
    durationSeconds: number | null;
    errorCode: string | null;
  };
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  expiresAt: string;
};

export type PlaybackResponse = {
  manifestUrl: string;
  expiresAt: string;
};

export type CheckoutResponse = {
  orderId: string;
  checkoutUrl: string;
};

export type InstructorAnalytics = {
  courseCount: number;
  studentCount: number;
  completionCount: number;
  courseStats: Array<{
    courseId: string;
    title: string;
    enrollments: number;
    completions: number;
  }>;
};

export type InstructorEarnings = {
  currency: string;
  grossCents: number;
  netCents: number;
  series: Array<{
    date: string;
    netCents: number;
  }>;
  items: Array<{
    id: string;
    courseId: string;
    amountCents: number;
    netCents: number;
    createdAt: string;
  }>;
  page?: number;
  pageSize?: number;
  total?: number;
};

export type AdminIdentityAnalytics = {
  users: number;
  activeInstructors: number;
};

export type AdminCoreAnalytics = {
  courses: number;
  enrollments: number;
};
