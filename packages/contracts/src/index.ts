import { z } from 'zod';

export const UuidSchema = z.string().uuid();
export const IsoDateSchema = z.string().datetime();
export const RoleSchema = z.enum(['STUDENT', 'INSTRUCTOR', 'ADMIN']);
export const UserSchema = z.object({
  id: UuidSchema,
  email: z.string().email().max(254),
  name: z.string().min(1).max(80),
  role: RoleSchema,
  active: z.boolean(),
});
export type User = z.infer<typeof UserSchema>;

export const CourseStatusSchema = z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']);
export const LessonKindSchema = z.enum(['VIDEO', 'TEXT']);
export const LessonSchema = z.object({
  id: UuidSchema,
  title: z.string(),
  position: z.number().int().positive(),
  kind: LessonKindSchema,
  required: z.boolean(),
  mediaAssetId: UuidSchema.nullable().optional(),
  body: z.string().optional(),
});
export const SectionSchema = z.object({
  id: UuidSchema,
  title: z.string(),
  position: z.number().int().positive(),
  lessons: z.array(LessonSchema),
});
export const CourseSchema = z.object({
  id: UuidSchema,
  instructorId: UuidSchema,
  instructorName: z.string(),
  title: z.string(),
  slug: z.string(),
  description: z.string(),
  thumbnailUrl: z.string().url().nullable(),
  priceCents: z.number().int().nonnegative(),
  currency: z.string().length(3),
  status: CourseStatusSchema,
  sectionCount: z.number().int().nonnegative(),
  lessonCount: z.number().int().nonnegative(),
});
export type Course = z.infer<typeof CourseSchema>;
export const CourseDetailSchema = CourseSchema.extend({
  sections: z.array(SectionSchema),
});
export type CourseDetail = z.infer<typeof CourseDetailSchema>;

export const EnrollmentSchema = z.object({
  id: UuidSchema,
  userId: UuidSchema,
  courseId: UuidSchema,
  source: z.enum(['FREE', 'PAID']),
  enrolledAt: IsoDateSchema,
  progressPercent: z.number().min(0).max(100),
  completedLessons: z.number().int().nonnegative(),
  totalLessons: z.number().int().nonnegative(),
  passedRequiredQuizzes: z.number().int().nonnegative(),
  totalRequiredQuizzes: z.number().int().nonnegative(),
  certificateEligible: z.boolean(),
});
export type Enrollment = z.infer<typeof EnrollmentSchema>;

export const QuizOptionStudentSchema = z.object({
  id: UuidSchema,
  text: z.string(),
});
export const QuizOptionAuthorSchema = QuizOptionStudentSchema.extend({
  isCorrect: z.boolean(),
});
export const QuizQuestionStudentSchema = z.object({
  id: UuidSchema,
  text: z.string(),
  position: z.number().int().positive(),
  points: z.number().int().positive(),
  options: z.array(QuizOptionStudentSchema),
});
export const QuizQuestionAuthorSchema = QuizQuestionStudentSchema.extend({
  options: z.array(QuizOptionAuthorSchema),
});
export const QuizStudentSchema = z.object({
  id: UuidSchema,
  courseId: UuidSchema,
  title: z.string(),
  passPercent: z.number().int().min(0).max(100),
  required: z.boolean(),
  questions: z.array(QuizQuestionStudentSchema),
});
export const QuizAuthorSchema = QuizStudentSchema.extend({
  questions: z.array(QuizQuestionAuthorSchema),
});
export const QuizSummarySchema = z.object({
  id: UuidSchema,
  courseId: UuidSchema,
  title: z.string(),
  passPercent: z.number().int().min(0).max(100),
  required: z.boolean(),
});

export const AssetStatusSchema = z.enum([
  'AWAITING_UPLOAD',
  'QUEUED',
  'PROCESSING',
  'READY',
  'FAILED',
]);
export const AssetSchema = z.object({
  id: UuidSchema,
  lessonId: UuidSchema,
  courseId: UuidSchema,
  status: AssetStatusSchema,
  mimeType: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  durationSeconds: z.number().nonnegative().nullable(),
  errorCode: z.string().nullable(),
});
export type Asset = z.infer<typeof AssetSchema>;

export const MediaUploadInputSchema = z.object({
  lessonId: UuidSchema,
  mimeType: z.literal('video/mp4'),
  sizeBytes: z.number().int().positive().max(104_857_600),
}).strict();
export type MediaUploadInput = z.infer<typeof MediaUploadInputSchema>;

export const LiveClassSchema = z.object({
  id: UuidSchema,
  courseId: UuidSchema,
  title: z.string(),
  startsAt: IsoDateSchema,
  endsAt: IsoDateSchema,
  status: z.enum(['SCHEDULED', 'ENDED', 'CANCELED']),
});
export type LiveClass = z.infer<typeof LiveClassSchema>;

export const OrderSchema = z.object({
  id: UuidSchema,
  courseId: UuidSchema,
  amountCents: z.number().int().nonnegative(),
  currency: z.string().length(3),
  status: z.enum(['PENDING', 'PAID', 'EXPIRED', 'FAILED']),
  fulfillmentStatus: z.enum(['PENDING', 'PROCESSING', 'DONE', 'FAILED']),
  createdAt: IsoDateSchema,
});
export type Order = z.infer<typeof OrderSchema>;

export const CertificateSchema = z.object({
  id: UuidSchema,
  courseId: UuidSchema,
  studentName: z.string(),
  courseTitle: z.string(),
  verificationCode: z.string(),
  issuedAt: IsoDateSchema,
});
export type Certificate = z.infer<typeof CertificateSchema>;

export const ErrorCodeSchema = z.string().regex(/^[A-Z][A-Z0-9_]*$/);
export const RequestIdSchema = z.string().min(1).max(64);
export const ErrorBodySchema = z.object({
  code: ErrorCodeSchema,
  message: z.string(),
  details: z.unknown().optional(),
  requestId: RequestIdSchema,
});
export const ErrorEnvelopeSchema = z.object({ error: ErrorBodySchema });
export const DataEnvelopeSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({ data: dataSchema });
export const PaginatedDataSchema = <T extends z.ZodTypeAny>(itemSchema: T) =>
  z.object({
    items: z.array(itemSchema),
    page: z.number().int().positive(),
    pageSize: z.number().int().positive().max(100),
    total: z.number().int().nonnegative(),
  });

export const RegisterInputSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
    password: z.string().min(12).max(128),
  })
  .strict();
export const LoginInputSchema = z
  .object({
    email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
    password: z.string().min(1).max(128),
  })
  .strict();
export const RefreshInputSchema = z.object({ refreshToken: z.string().min(1).max(8192) }).strict();
export const LogoutInputSchema = z
  .object({
    accessToken: z.string().min(1).max(8192).optional(),
    refreshToken: z.string().min(1).max(8192).optional(),
  })
  .strict();
export const AdminUserPatchSchema = z
  .object({
    role: RoleSchema.optional(),
    active: z.boolean().optional(),
  })
  .strict()
  .refine((value) => value.role !== undefined || value.active !== undefined, {
    message: 'Provide at least one user field to update.',
  });

export const TokenEnvelopeSchema = z.object({
  user: UserSchema,
  accessToken: z.string(),
  refreshToken: z.string(),
  accessExpiresAt: IsoDateSchema,
  refreshExpiresAt: IsoDateSchema,
});

export type RegisterInput = z.infer<typeof RegisterInputSchema>;
export type LoginInput = z.infer<typeof LoginInputSchema>;
export type RefreshInput = z.infer<typeof RefreshInputSchema>;
export type LogoutInput = z.infer<typeof LogoutInputSchema>;
export type AdminUserPatch = z.infer<typeof AdminUserPatchSchema>;
export type TokenEnvelope = z.infer<typeof TokenEnvelopeSchema>;

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export const CourseCreateInputSchema = z.object({
  title: z.string().min(1).max(160),
  description: z.string(),
  priceCents: z.number().int().nonnegative(),
  thumbnailUrl: z.string().url().nullable().optional(),
}).strict();
export const CoursePatchInputSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  description: z.string().optional(),
  priceCents: z.number().int().nonnegative().optional(),
  thumbnailUrl: z.string().url().nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: 'Provide at least one course field to update.',
});

export const SectionCreateInputSchema = z.object({
  title: z.string().min(1).max(160),
  position: z.number().int().positive(),
}).strict();
export const SectionPatchInputSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  position: z.number().int().positive().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: 'Provide at least one section field to update.',
});

export const LessonCreateInputSchema = z.object({
  title: z.string().min(1).max(160),
  position: z.number().int().positive(),
  kind: LessonKindSchema,
  body: z.string().optional(),
  required: z.boolean().default(true),
}).strict();
export const LessonPatchInputSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  position: z.number().int().positive().optional(),
  body: z.string().nullable().optional(),
  required: z.boolean().optional(),
  mediaAssetId: UuidSchema.nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: 'Provide at least one lesson field to update.',
});
export const LessonProgressInputSchema = z.object({ completed: z.literal(true) }).strict();

export const QuizWriteInputSchema = z.object({
  title: z.string().min(1).max(160),
  passPercent: z.number().int().min(0).max(100).default(70),
  required: z.boolean().default(true),
  questions: z.array(z.object({
    text: z.string().min(1),
    position: z.number().int().positive(),
    points: z.number().int().positive(),
    options: z.array(z.object({ text: z.string().min(1), isCorrect: z.boolean() }).strict()).min(2),
  }).strict()).min(1),
}).strict().superRefine((value, context) => {
  for (const [index, question] of value.questions.entries()) {
    if (question.options.filter((option) => option.isCorrect).length !== 1) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['questions', index, 'options'],
        message: 'Each question must have exactly one correct option.',
      });
    }
  }
  if (new Set(value.questions.map((question) => question.position)).size !== value.questions.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['questions'], message: 'Question positions must be unique.' });
  }
});
export const QuizAttemptInputSchema = z.object({
  clientAttemptId: UuidSchema,
  answers: z.array(z.object({ questionId: UuidSchema, optionId: UuidSchema }).strict()),
}).strict();
export const LiveClassCreateInputSchema = z.object({
  title: z.string().min(1).max(160),
  startsAt: IsoDateSchema,
  endsAt: IsoDateSchema,
}).strict();

export type CourseCreateInput = z.infer<typeof CourseCreateInputSchema>;
export type CoursePatchInput = z.infer<typeof CoursePatchInputSchema>;
export type SectionCreateInput = z.infer<typeof SectionCreateInputSchema>;
export type SectionPatchInput = z.infer<typeof SectionPatchInputSchema>;
export type LessonCreateInput = z.infer<typeof LessonCreateInputSchema>;
export type LessonPatchInput = z.infer<typeof LessonPatchInputSchema>;
export type QuizWriteInput = z.infer<typeof QuizWriteInputSchema>;
export type QuizAttemptInput = z.infer<typeof QuizAttemptInputSchema>;

export const CheckoutInputSchema = z.object({
  courseId: UuidSchema,
  clientRequestId: UuidSchema,
}).strict();
export type CheckoutInput = z.infer<typeof CheckoutInputSchema>;

export const InternalIntrospectInputSchema = z.object({ accessToken: z.string().min(1).max(8192) }).strict();
export const InternalResolveUsersInputSchema = z
  .object({ userIds: z.array(UuidSchema).min(1).max(100) })
  .strict();
export const InternalIdentityUserSchema = z.object({
  id: UuidSchema,
  name: z.string(),
  active: z.boolean(),
});

