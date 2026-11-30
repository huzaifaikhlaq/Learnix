import { randomUUID } from 'node:crypto';
import express, { type Express, type Request } from 'express';
import { z } from 'zod';
import { AccessToken } from 'livekit-server-sdk';
import {
  CourseCreateInputSchema,
  CoursePatchInputSchema,
  LessonCreateInputSchema,
  LessonPatchInputSchema,
  LessonProgressInputSchema,
  LiveClassCreateInputSchema,
  PaginationQuerySchema,
  QuizAttemptInputSchema,
  QuizWriteInputSchema,
  SectionCreateInputSchema,
  SectionPatchInputSchema,
  UuidSchema,
} from '@learnix/contracts';
import {
  addFinalErrorHandlers,
  addHealthRoutes,
  asyncRoute,
  createApiApp,
  HttpError,
  requireBffCaller,
  requireCurrentUser,
  requireInternalCaller,
  sendData,
  type AuthenticatedUser,
  type ServiceAuthConfig,
} from '@learnix/service-kit';
import { Prisma, PrismaClient } from '../generated/client/index.js';

export type CoreDependencies = {
  prisma: PrismaClient;
  auth: ServiceAuthConfig;
  mediaApiUrl: string;
  livekit?: { serverUrl: string; apiKey: string; apiSecret: string };
  fetcher?: typeof fetch;
  checkReadiness?: () => Promise<void>;
};

const courseSummarySelect = {
  id: true,
  instructorId: true,
  title: true,
  slug: true,
  description: true,
  thumbnailUrl: true,
  priceCents: true,
  currency: true,
  status: true,
  sections: { select: { _count: { select: { lessons: true } } } },
} satisfies Prisma.CourseSelect;

const courseDetailInclude = {
  sections: {
    orderBy: { position: 'asc' as const },
    include: { lessons: { orderBy: { position: 'asc' as const } } },
  },
} satisfies Prisma.CourseInclude;

const enrollmentInclude = {
  course: {
    include: {
      sections: { include: { lessons: true } },
      quizzes: true,
    },
  },
  progress: true,
  quizAttempts: { where: { passed: true }, include: { quiz: { select: { required: true } } } },
} satisfies Prisma.EnrollmentInclude;

type CourseSummaryRecord = Prisma.CourseGetPayload<{ select: typeof courseSummarySelect }>;
type CourseDetailRecord = Prisma.CourseGetPayload<{ include: typeof courseDetailInclude }>;
type EnrollmentRecord = Prisma.EnrollmentGetPayload<{ include: typeof enrollmentInclude }>;

const quizDetailInclude = {
  questions: { orderBy: { position: 'asc' as const }, include: { options: true } },
} satisfies Prisma.QuizInclude;

type QuizDetailRecord = Prisma.QuizGetPayload<{ include: typeof quizDetailInclude }>;

function requiredIdentity(req: Request) {
  if (!req.authenticatedUser) throw new HttpError(401, 'INVALID_ACCESS_TOKEN', 'Authentication is required.');
  return req.authenticatedUser;
}

function requireRole(req: Request, ...roles: Array<'STUDENT' | 'INSTRUCTOR' | 'ADMIN'>) {
  const user = requiredIdentity(req);
  if (!roles.includes(user.role)) {
    throw new HttpError(403, 'FORBIDDEN', 'This action is not allowed for this account.');
  }
  return user;
}

function slugBase(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 160) || 'course';
}

async function resolveInstructorNames(
  deps: CoreDependencies,
  instructorIds: string[],
): Promise<Map<string, string>> {
  const ids = [...new Set(instructorIds)];
  if (ids.length === 0) return new Map();
  const fetcher = deps.fetcher ?? deps.auth.fetcher ?? fetch;
  let response: Response;
  try {
    response = await fetcher(
      `${deps.auth.identityApiUrl.replace(/\/$/, '')}/internal/v1/users/resolve`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-service-id': deps.auth.serviceId,
          'x-service-key': deps.auth.serviceKey,
        },
        body: JSON.stringify({ userIds: ids }),
        signal: AbortSignal.timeout(5000),
      },
    );
  } catch {
    throw new HttpError(503, 'IDENTITY_UNAVAILABLE', 'Identity service is temporarily unavailable.');
  }
  const payload = await response.json().catch(() => null) as unknown;
  if (!response.ok) {
    throw new HttpError(503, 'IDENTITY_UNAVAILABLE', 'Identity service is temporarily unavailable.');
  }
  const data = typeof payload === 'object' && payload !== null && 'data' in payload ? payload.data : null;
  if (typeof data !== 'object' || data === null || !('items' in data) || !Array.isArray(data.items)) {
    throw new HttpError(503, 'IDENTITY_UNAVAILABLE', 'Identity service returned an invalid response.');
  }
  const names = new Map<string, string>();
  for (const item of data.items) {
    if (
      typeof item === 'object' && item !== null && 'id' in item && typeof item.id === 'string' &&
      'name' in item && typeof item.name === 'string'
    ) names.set(item.id, item.name);
  }
  if (ids.some((id) => !names.has(id))) {
    throw new HttpError(503, 'IDENTITY_UNAVAILABLE', 'Course instructor details are temporarily unavailable.');
  }
  return names;
}

function courseSummary(course: CourseSummaryRecord | CourseDetailRecord, instructorName: string) {
  const sections = course.sections;
  const lessonCount = sections.reduce((sum, section) => {
    if ('_count' in section) return sum + section._count.lessons;
    return sum + section.lessons.length;
  }, 0);
  return {
    id: course.id,
    instructorId: course.instructorId,
    instructorName,
    title: course.title,
    slug: course.slug,
    description: course.description,
    thumbnailUrl: course.thumbnailUrl,
    priceCents: course.priceCents,
    currency: course.currency,
    status: course.status,
    sectionCount: sections.length,
    lessonCount,
  };
}

async function mapEnrollment(record: EnrollmentRecord) {
  const lessons = record.course.sections.flatMap((section) => section.lessons);
  const completedLessonIds = new Set(
    record.progress.filter((entry) => entry.completedAt !== null).map((entry) => entry.lessonId),
  );
  const requiredLessons = lessons.filter((lesson) => lesson.required);
  const requiredQuizzes = record.course.quizzes.filter((quiz) => quiz.required);
  const passedRequiredQuizIds = new Set(
    record.quizAttempts.filter((attempt) => attempt.quiz.required).map((attempt) => attempt.quizId),
  );
  const completedLessons = lessons.filter((lesson) => completedLessonIds.has(lesson.id)).length;
  const totalLessons = lessons.length;
  const passedRequiredQuizzes = requiredQuizzes.filter((quiz) => passedRequiredQuizIds.has(quiz.id)).length;
  const totalRequiredQuizzes = requiredQuizzes.length;
  const requiredLessonsComplete = requiredLessons.every((lesson) => completedLessonIds.has(lesson.id));
  const requiredQuizzesPassed = requiredQuizzes.every((quiz) => passedRequiredQuizIds.has(quiz.id));
  return {
    id: record.id,
    userId: record.userId,
    courseId: record.courseId,
    source: record.source,
    enrolledAt: record.enrolledAt.toISOString(),
    progressPercent: totalLessons === 0 ? 0 : Math.floor((completedLessons / totalLessons) * 100),
    completedLessons,
    totalLessons,
    passedRequiredQuizzes,
    totalRequiredQuizzes,
    certificateEligible: requiredLessonsComplete && requiredQuizzesPassed,
  };
}

function parseCourseId(value: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Course id must be a UUID.');
  }
  return value;
}

function courseIdParam(value: string | string[] | undefined): string {
  if (typeof value !== 'string') throw new HttpError(400, 'VALIDATION_ERROR', 'Course id must be a UUID.');
  return parseCourseId(value);
}

function uuidParam(value: string | string[] | undefined, label: string): string {
  if (
    typeof value !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  ) throw new HttpError(400, 'VALIDATION_ERROR', `${label} must be a UUID.`);
  return value;
}

async function requireEditableCourse(deps: CoreDependencies, courseId: string, instructorId: string) {
  const course = await deps.prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, instructorId: true, status: true },
  });
  if (!course) throw new HttpError(404, 'NOT_FOUND', 'Course not found.');
  if (course.instructorId !== instructorId) throw new HttpError(403, 'FORBIDDEN', 'Only the course instructor can manage it.');
  if (course.status !== 'DRAFT') throw new HttpError(409, 'COURSE_PUBLISHED', 'Published course curriculum cannot be changed.');
  const enrollments = await deps.prisma.enrollment.count({ where: { courseId } });
  if (enrollments > 0) throw new HttpError(409, 'COURSE_IN_USE', 'Course curriculum cannot change after enrollment.');
  return course;
}

async function requireCourseOwner(deps: CoreDependencies, courseId: string, instructorId: string) {
  const course = await deps.prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, instructorId: true, status: true },
  });
  if (!course) throw new HttpError(404, 'NOT_FOUND', 'Course not found.');
  if (course.instructorId !== instructorId) throw new HttpError(403, 'FORBIDDEN', 'Only the course instructor can manage it.');
  return course;
}

type InternalAssetStatus = {
  assetId: string;
  lessonId: string;
  courseId: string;
  instructorId: string;
  status: 'AWAITING_UPLOAD' | 'QUEUED' | 'PROCESSING' | 'READY' | 'FAILED';
};

async function getInternalAssetStatus(deps: CoreDependencies, assetId: string): Promise<InternalAssetStatus> {
  let response: Response;
  try {
    response = await (deps.fetcher ?? deps.auth.fetcher ?? fetch)(
      `${deps.mediaApiUrl.replace(/\/$/, '')}/internal/v1/assets/${assetId}/internal-status`,
      {
        headers: {
          'x-service-id': 'core',
          'x-service-key': deps.auth.serviceKey,
        },
        signal: AbortSignal.timeout(5000),
      },
    );
  } catch {
    throw new HttpError(503, 'MEDIA_UNAVAILABLE', 'Media service is temporarily unavailable.');
  }
  const payload = await response.json().catch(() => null) as unknown;
  if (!response.ok) {
    if (response.status === 404) throw new HttpError(404, 'MEDIA_ASSET_NOT_FOUND', 'Media asset not found.');
    throw new HttpError(503, 'MEDIA_UNAVAILABLE', 'Media service is temporarily unavailable.');
  }
  const data = typeof payload === 'object' && payload !== null && 'data' in payload ? payload.data : null;
  if (
    typeof data !== 'object' || data === null ||
    !('assetId' in data) || typeof data.assetId !== 'string' ||
    !('lessonId' in data) || typeof data.lessonId !== 'string' ||
    !('courseId' in data) || typeof data.courseId !== 'string' ||
    !('instructorId' in data) || typeof data.instructorId !== 'string' ||
    !('status' in data) || !['AWAITING_UPLOAD', 'QUEUED', 'PROCESSING', 'READY', 'FAILED'].includes(String(data.status))
  ) throw new HttpError(503, 'MEDIA_UNAVAILABLE', 'Media service returned an invalid response.');
  return data as InternalAssetStatus;
}

async function getCourseLearningAccess(
  deps: CoreDependencies,
  courseId: string,
  user: AuthenticatedUser,
) {
  const course = await deps.prisma.course.findUnique({ where: { id: courseId }, include: courseDetailInclude });
  if (!course) throw new HttpError(404, 'NOT_FOUND', 'Course not found.');
  const isOwner = user.id === course.instructorId;
  const isAdmin = user.role === 'ADMIN';
  const enrollment = user.role === 'STUDENT' ? await deps.prisma.enrollment.findUnique({
    where: { userId_courseId: { userId: user.id, courseId } },
    include: enrollmentInclude,
  }) : null;
  if (!isOwner && !isAdmin && !enrollment) {
    throw new HttpError(403, 'LEARNING_ACCESS_REQUIRED', 'Enrollment is required to access course learning content.');
  }
  return { course, isOwner, isAdmin, enrollment };
}

function quizResponse(quiz: QuizDetailRecord, author: boolean) {
  return {
    id: quiz.id,
    courseId: quiz.courseId,
    title: quiz.title,
    passPercent: quiz.passPercent,
    required: quiz.required,
    questions: quiz.questions.map((question) => ({
      id: question.id,
      text: question.text,
      position: question.position,
      points: question.points,
      options: question.options.map((option) => ({
        id: option.id,
        text: option.text,
        ...(author ? { isCorrect: option.isCorrect } : {}),
      })),
    })),
  };
}

function quizCreateInput(input: ReturnType<typeof QuizWriteInputSchema.parse>) {
  return {
    title: input.title,
    passPercent: input.passPercent,
    required: input.required,
    questions: {
      create: input.questions.map((question) => ({
        text: question.text,
        position: question.position,
        points: question.points,
        options: { create: question.options },
      })),
    },
  };
}

function certificateDto(certificate: {
  id: string;
  studentName: string;
  courseTitle: string;
  verificationCode: string;
  issuedAt: Date;
  enrollment: { courseId: string };
}) {
  return {
    id: certificate.id,
    courseId: certificate.enrollment.courseId,
    studentName: certificate.studentName,
    courseTitle: certificate.courseTitle,
    verificationCode: certificate.verificationCode,
    issuedAt: certificate.issuedAt.toISOString(),
  };
}

function escapePdfText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[^\x20-\x7e\xa0-\xff]/g, '?')
    .replace(/[\\()]/g, '\\$&');
}

function certificatePdf(certificate: {
  studentName: string;
  courseTitle: string;
  verificationCode: string;
  issuedAt: Date;
}): Buffer {
  const content = [
    'BT /F1 26 Tf 72 720 Td (Certificate of Completion) Tj',
    `/F1 15 Tf 0 -58 Td (${escapePdfText(certificate.studentName)}) Tj`,
    `/F1 12 Tf 0 -30 Td (has completed the course) Tj`,
    `/F1 18 Tf 0 -36 Td (${escapePdfText(certificate.courseTitle)}) Tj`,
    `/F1 11 Tf 0 -54 Td (Issued ${certificate.issuedAt.toISOString().slice(0, 10)}) Tj`,
    `/F1 10 Tf 0 -24 Td (Verification code: ${escapePdfText(certificate.verificationCode)}) Tj ET`,
  ].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
  ];
  let output = '%PDF-1.4\n';
  const offsets = [0];
  for (let index = 0; index < objects.length; index += 1) {
    offsets.push(Buffer.byteLength(output, 'latin1'));
    output += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(output, 'latin1');
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) output += `${String(offset).padStart(10, '0')} 00000 n \n`;
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(output, 'latin1');
}

function liveClassDto(liveClass: {
  id: string;
  courseId: string;
  title: string;
  startsAt: Date;
  endsAt: Date;
  status: 'SCHEDULED' | 'ENDED' | 'CANCELED';
}) {
  return {
    id: liveClass.id,
    courseId: liveClass.courseId,
    title: liveClass.title,
    startsAt: liveClass.startsAt.toISOString(),
    endsAt: liveClass.endsAt.toISOString(),
    status: liveClass.status,
  };
}

export function createCoreApp(deps: CoreDependencies): Express {
  const app = createApiApp();
  addHealthRoutes(app, async () => {
    if (deps.checkReadiness) await deps.checkReadiness();
    else await deps.prisma.$queryRaw`SELECT 1`;
  });

  const api = express.Router();
  const requireBff = requireBffCaller(deps.auth);
  const optionalUser = requireCurrentUser(deps.auth, true);
  const authenticatedUser = requireCurrentUser(deps.auth);

  api.get('/courses', requireBff, asyncRoute(async (req, res) => {
    const { page, pageSize } = PaginationQuerySchema.parse(req.query);
    const qValue = req.query.q;
    if (qValue !== undefined && (typeof qValue !== 'string' || qValue.length > 200)) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Search query must be a string of at most 200 characters.');
    }
    const q = typeof qValue === 'string' ? qValue.trim() : '';
    const where: Prisma.CourseWhereInput = {
      status: 'PUBLISHED',
      ...(q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }] } : {}),
    };
    const [items, total] = await Promise.all([
      deps.prisma.course.findMany({
        where,
        select: courseSummarySelect,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      }),
      deps.prisma.course.count({ where }),
    ]);
    const names = await resolveInstructorNames(deps, items.map((course) => course.instructorId));
    sendData(res, 200, {
      items: items.map((course) => courseSummary(course, names.get(course.instructorId)!)),
      page,
      pageSize,
      total,
    });
  }));

  api.get('/courses/:courseId', requireBff, optionalUser, asyncRoute(async (req, res) => {
    const courseId = courseIdParam(req.params.courseId);
    const course = await deps.prisma.course.findUnique({ where: { id: courseId }, include: courseDetailInclude });
    if (!course) throw new HttpError(404, 'NOT_FOUND', 'Course not found.');
    const user = req.authenticatedUser;
    const hasAuthorAccess = user?.role === 'ADMIN' || user?.id === course.instructorId;
    const enrollment = user ? await deps.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: user.id, courseId } },
      select: { id: true },
    }) : null;
    if (course.status !== 'PUBLISHED' && !hasAuthorAccess) {
      throw new HttpError(404, 'NOT_FOUND', 'Course not found.');
    }
    const canViewLessonContent = hasAuthorAccess || enrollment !== null;
    const names = await resolveInstructorNames(deps, [course.instructorId]);
    const detail = {
      ...courseSummary(course, names.get(course.instructorId)!),
      sections: course.sections.map((section) => ({
        id: section.id,
        title: section.title,
        position: section.position,
        lessons: section.lessons.map((lesson) => ({
          id: lesson.id,
          title: lesson.title,
          position: lesson.position,
          kind: lesson.kind,
          required: lesson.required,
          ...(canViewLessonContent && lesson.mediaAssetId ? { mediaAssetId: lesson.mediaAssetId } : {}),
          ...(canViewLessonContent && lesson.body !== null ? { body: lesson.body } : {}),
        })),
      })),
    };
    sendData(res, 200, detail);
  }));

  api.post('/courses', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const user = requireRole(req, 'INSTRUCTOR');
    const input = CourseCreateInputSchema.parse(req.body);
    const id = randomUUID();
    const course = await deps.prisma.course.create({
      data: {
        id,
        instructorId: user.id,
        title: input.title,
        description: input.description,
        priceCents: input.priceCents,
        thumbnailUrl: input.thumbnailUrl ?? null,
        slug: `${slugBase(input.title)}-${id.slice(0, 8)}`,
      },
      select: courseSummarySelect,
    });
    sendData(res, 201, courseSummary(course, user.name));
  }));

  api.patch('/courses/:courseId', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const courseId = courseIdParam(req.params.courseId);
    const user = requiredIdentity(req);
    const input = CoursePatchInputSchema.parse(req.body);
    const current = await deps.prisma.course.findUnique({ where: { id: courseId } });
    if (!current) throw new HttpError(404, 'NOT_FOUND', 'Course not found.');
    if (current.instructorId !== user.id) throw new HttpError(403, 'FORBIDDEN', 'Only the course instructor can update it.');
    const updated = await deps.prisma.course.update({
      where: { id: courseId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.priceCents !== undefined ? { priceCents: input.priceCents } : {}),
        ...(input.thumbnailUrl !== undefined ? { thumbnailUrl: input.thumbnailUrl } : {}),
      },
      include: courseDetailInclude,
    });
    sendData(res, 200, courseSummary(updated, user.name));
  }));

  api.get('/instructor/courses', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const user = requireRole(req, 'INSTRUCTOR');
    const { page, pageSize } = PaginationQuerySchema.parse(req.query);
    const where = { instructorId: user.id };
    const [items, total] = await Promise.all([
      deps.prisma.course.findMany({
        where,
        select: courseSummarySelect,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      }),
      deps.prisma.course.count({ where }),
    ]);
    sendData(res, 200, {
      items: items.map((course) => courseSummary(course, user.name)),
      page,
      pageSize,
      total,
    });
  }));

  api.post('/courses/:courseId/sections', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const courseId = courseIdParam(req.params.courseId);
    const user = requireRole(req, 'INSTRUCTOR');
    await requireEditableCourse(deps, courseId, user.id);
    const input = SectionCreateInputSchema.parse(req.body);
    const section = await deps.prisma.section.create({
      data: { courseId, title: input.title, position: input.position },
      include: { lessons: { orderBy: { position: 'asc' } } },
    });
    sendData(res, 201, {
      id: section.id,
      title: section.title,
      position: section.position,
      lessons: section.lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        position: lesson.position,
        kind: lesson.kind,
        required: lesson.required,
        ...(lesson.mediaAssetId ? { mediaAssetId: lesson.mediaAssetId } : {}),
        ...(lesson.body !== null ? { body: lesson.body } : {}),
      })),
    });
  }));

  api.patch('/sections/:sectionId', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const sectionId = uuidParam(req.params.sectionId, 'Section id');
    const user = requireRole(req, 'INSTRUCTOR');
    const input = SectionPatchInputSchema.parse(req.body);
    const current = await deps.prisma.section.findUnique({ where: { id: sectionId }, select: { id: true, courseId: true } });
    if (!current) throw new HttpError(404, 'NOT_FOUND', 'Section not found.');
    await requireEditableCourse(deps, current.courseId, user.id);
    const section = await deps.prisma.section.update({
      where: { id: sectionId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.position !== undefined ? { position: input.position } : {}),
      },
      include: { lessons: { orderBy: { position: 'asc' } } },
    });
    sendData(res, 200, {
      id: section.id,
      title: section.title,
      position: section.position,
      lessons: section.lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        position: lesson.position,
        kind: lesson.kind,
        required: lesson.required,
        ...(lesson.mediaAssetId ? { mediaAssetId: lesson.mediaAssetId } : {}),
        ...(lesson.body !== null ? { body: lesson.body } : {}),
      })),
    });
  }));

  api.delete('/sections/:sectionId', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const sectionId = uuidParam(req.params.sectionId, 'Section id');
    const user = requireRole(req, 'INSTRUCTOR');
    const section = await deps.prisma.section.findUnique({
      where: { id: sectionId },
      include: { _count: { select: { lessons: true } } },
    });
    if (!section) throw new HttpError(404, 'NOT_FOUND', 'Section not found.');
    await requireEditableCourse(deps, section.courseId, user.id);
    if (section._count.lessons !== 0) throw new HttpError(409, 'SECTION_NOT_EMPTY', 'Only empty sections can be deleted.');
    await deps.prisma.section.delete({ where: { id: sectionId } });
    res.status(204).end();
  }));

  api.post('/sections/:sectionId/lessons', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const sectionId = uuidParam(req.params.sectionId, 'Section id');
    const user = requireRole(req, 'INSTRUCTOR');
    const section = await deps.prisma.section.findUnique({ where: { id: sectionId }, select: { id: true, courseId: true } });
    if (!section) throw new HttpError(404, 'NOT_FOUND', 'Section not found.');
    await requireEditableCourse(deps, section.courseId, user.id);
    const input = LessonCreateInputSchema.parse(req.body);
    const lesson = await deps.prisma.lesson.create({
      data: {
        sectionId,
        title: input.title,
        position: input.position,
        kind: input.kind,
        body: input.body ?? null,
        required: input.required,
      },
    });
    sendData(res, 201, {
      id: lesson.id,
      title: lesson.title,
      position: lesson.position,
      kind: lesson.kind,
      required: lesson.required,
      ...(lesson.body !== null ? { body: lesson.body } : {}),
    });
  }));

  api.patch('/lessons/:lessonId', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const lessonId = uuidParam(req.params.lessonId, 'Lesson id');
    const user = requireRole(req, 'INSTRUCTOR');
    const input = LessonPatchInputSchema.parse(req.body);
    const current = await deps.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { section: { select: { courseId: true } } },
    });
    if (!current) throw new HttpError(404, 'NOT_FOUND', 'Lesson not found.');
    const course = await requireEditableCourse(deps, current.section.courseId, user.id);
    if (input.mediaAssetId) {
      const asset = await getInternalAssetStatus(deps, input.mediaAssetId);
      if (
        asset.lessonId !== lessonId || asset.courseId !== course.id || asset.instructorId !== user.id
      ) throw new HttpError(403, 'MEDIA_ASSET_MISMATCH', 'Media asset does not belong to this lesson and course.');
    }
    const lesson = await deps.prisma.lesson.update({
      where: { id: lessonId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.position !== undefined ? { position: input.position } : {}),
        ...(input.body !== undefined ? { body: input.body } : {}),
        ...(input.required !== undefined ? { required: input.required } : {}),
        ...(input.mediaAssetId !== undefined ? { mediaAssetId: input.mediaAssetId } : {}),
      },
    });
    sendData(res, 200, {
      id: lesson.id,
      title: lesson.title,
      position: lesson.position,
      kind: lesson.kind,
      required: lesson.required,
      ...(lesson.mediaAssetId ? { mediaAssetId: lesson.mediaAssetId } : {}),
      ...(lesson.body !== null ? { body: lesson.body } : {}),
    });
  }));

  api.delete('/lessons/:lessonId', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const lessonId = uuidParam(req.params.lessonId, 'Lesson id');
    const user = requireRole(req, 'INSTRUCTOR');
    const lesson = await deps.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { section: { select: { courseId: true } }, _count: { select: { progress: true } } },
    });
    if (!lesson) throw new HttpError(404, 'NOT_FOUND', 'Lesson not found.');
    await requireEditableCourse(deps, lesson.section.courseId, user.id);
    if (lesson._count.progress !== 0) throw new HttpError(409, 'LESSON_IN_USE', 'Lessons with progress cannot be deleted.');
    await deps.prisma.lesson.delete({ where: { id: lessonId } });
    res.status(204).end();
  }));

  api.post('/courses/:courseId/publish', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const courseId = courseIdParam(req.params.courseId);
    const user = requireRole(req, 'INSTRUCTOR');
    const course = await requireCourseOwner(deps, courseId, user.id);
    if (course.status === 'ARCHIVED') throw new HttpError(409, 'COURSE_ARCHIVED', 'Archived courses cannot be published.');
    const details = await deps.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        sections: { include: { lessons: true } },
        quizzes: { include: { questions: { include: { options: true } } } },
      },
    });
    if (!details) throw new HttpError(404, 'NOT_FOUND', 'Course not found.');
    for (const lesson of details.sections.flatMap((section) => section.lessons)) {
      if (lesson.kind !== 'VIDEO') continue;
      if (!lesson.mediaAssetId) throw new HttpError(422, 'COURSE_NOT_READY', 'Every video lesson must have a ready media asset.');
      const asset = await getInternalAssetStatus(deps, lesson.mediaAssetId);
      if (
        asset.lessonId !== lesson.id || asset.courseId !== courseId ||
        asset.instructorId !== course.instructorId || asset.status !== 'READY'
      ) throw new HttpError(422, 'COURSE_NOT_READY', 'Every video lesson must have a ready media asset.');
    }
    for (const quiz of details.quizzes) {
      if (quiz.questions.length === 0 || quiz.questions.some((question) =>
        question.options.length < 2 || question.options.filter((option) => option.isCorrect).length !== 1
      )) throw new HttpError(422, 'COURSE_NOT_READY', 'Every quiz must have questions and one correct option per question.');
    }
    const updated = await deps.prisma.course.update({
      where: { id: courseId },
      data: { status: 'PUBLISHED' },
      select: courseSummarySelect,
    });
    sendData(res, 200, courseSummary(updated, user.name));
  }));

  api.get('/courses/:courseId/learning', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const courseId = courseIdParam(req.params.courseId);
    const user = requiredIdentity(req);
    const access = await getCourseLearningAccess(deps, courseId, user);
    const names = await resolveInstructorNames(deps, [access.course.instructorId]);
    const course = {
      ...courseSummary(access.course, names.get(access.course.instructorId)!),
      sections: access.course.sections.map((section) => ({
        id: section.id,
        title: section.title,
        position: section.position,
        lessons: section.lessons.map((lesson) => ({
          id: lesson.id,
          title: lesson.title,
          position: lesson.position,
          kind: lesson.kind,
          required: lesson.required,
          ...(lesson.mediaAssetId ? { mediaAssetId: lesson.mediaAssetId } : {}),
          ...(lesson.body !== null ? { body: lesson.body } : {}),
        })),
      })),
    };
    const quizzes = await deps.prisma.quiz.findMany({
      where: { courseId },
      select: { id: true, courseId: true, title: true, passPercent: true, required: true },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    sendData(res, 200, {
      course,
      enrollment: access.enrollment ? await mapEnrollment(access.enrollment) : null,
      quizzes,
      completedLessonIds: access.enrollment
        ? access.enrollment.progress.filter((entry) => entry.completedAt !== null).map((entry) => entry.lessonId)
        : [],
    });
  }));

  api.put('/lessons/:lessonId/progress', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const lessonId = uuidParam(req.params.lessonId, 'Lesson id');
    const user = requireRole(req, 'STUDENT');
    LessonProgressInputSchema.parse(req.body);
    const lesson = await deps.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { section: { select: { courseId: true } } },
    });
    if (!lesson) throw new HttpError(404, 'NOT_FOUND', 'Lesson not found.');
    const enrollment = await deps.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: user.id, courseId: lesson.section.courseId } },
      select: { id: true },
    });
    if (!enrollment) throw new HttpError(403, 'LEARNING_ACCESS_REQUIRED', 'Enrollment is required to record lesson progress.');
    await deps.prisma.lessonProgress.upsert({
      where: { enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId } },
      create: { enrollmentId: enrollment.id, lessonId, completedAt: new Date() },
      update: { completedAt: new Date() },
    });
    const record = await deps.prisma.enrollment.findUnique({
      where: { id: enrollment.id },
      include: enrollmentInclude,
    });
    if (!record) throw new HttpError(404, 'NOT_FOUND', 'Enrollment not found.');
    sendData(res, 200, await mapEnrollment(record));
  }));

  api.get('/courses/:courseId/quizzes', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const courseId = courseIdParam(req.params.courseId);
    await getCourseLearningAccess(deps, courseId, requiredIdentity(req));
    const items = await deps.prisma.quiz.findMany({
      where: { courseId },
      select: { id: true, courseId: true, title: true, passPercent: true, required: true },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    sendData(res, 200, items);
  }));

  api.post('/courses/:courseId/quizzes', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const courseId = courseIdParam(req.params.courseId);
    const user = requireRole(req, 'INSTRUCTOR');
    await requireEditableCourse(deps, courseId, user.id);
    const input = QuizWriteInputSchema.parse(req.body);
    const quiz = await deps.prisma.quiz.create({
      data: { courseId, ...quizCreateInput(input) },
      include: quizDetailInclude,
    });
    sendData(res, 201, quizResponse(quiz, true));
  }));

  api.get('/quizzes/:quizId', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const quizId = uuidParam(req.params.quizId, 'Quiz id');
    const user = requiredIdentity(req);
    const quiz = await deps.prisma.quiz.findUnique({ where: { id: quizId }, include: quizDetailInclude });
    if (!quiz) throw new HttpError(404, 'NOT_FOUND', 'Quiz not found.');
    const access = await getCourseLearningAccess(deps, quiz.courseId, user);
    sendData(res, 200, quizResponse(quiz, access.isOwner || access.isAdmin));
  }));

  api.put('/quizzes/:quizId', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const quizId = uuidParam(req.params.quizId, 'Quiz id');
    const user = requireRole(req, 'INSTRUCTOR');
    const quiz = await deps.prisma.quiz.findUnique({ where: { id: quizId }, select: { id: true, courseId: true } });
    if (!quiz) throw new HttpError(404, 'NOT_FOUND', 'Quiz not found.');
    await requireEditableCourse(deps, quiz.courseId, user.id);
    const attempts = await deps.prisma.quizAttempt.count({ where: { quizId } });
    if (attempts > 0) throw new HttpError(409, 'QUIZ_IN_USE', 'A quiz with submitted attempts cannot be replaced.');
    const input = QuizWriteInputSchema.parse(req.body);
    const updated = await deps.prisma.$transaction(async (tx) => {
      await tx.question.deleteMany({ where: { quizId } });
      return tx.quiz.update({
        where: { id: quizId },
        data: quizCreateInput(input),
        include: quizDetailInclude,
      });
    });
    sendData(res, 200, quizResponse(updated, true));
  }));

  api.post('/quizzes/:quizId/attempts', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const quizId = uuidParam(req.params.quizId, 'Quiz id');
    const user = requireRole(req, 'STUDENT');
    const input = QuizAttemptInputSchema.parse(req.body);
    const quiz = await deps.prisma.quiz.findUnique({ where: { id: quizId }, include: quizDetailInclude });
    if (!quiz) throw new HttpError(404, 'NOT_FOUND', 'Quiz not found.');
    const enrollment = await deps.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: user.id, courseId: quiz.courseId } },
      select: { id: true },
    });
    if (!enrollment) throw new HttpError(403, 'LEARNING_ACCESS_REQUIRED', 'Enrollment is required to submit a quiz.');
    const existing = await deps.prisma.quizAttempt.findUnique({
      where: { enrollmentId_quizId_clientAttemptId: {
        enrollmentId: enrollment.id,
        quizId,
        clientAttemptId: input.clientAttemptId,
      } },
    });
    if (existing) {
      sendData(res, 201, {
        id: existing.id,
        scorePoints: existing.scorePoints,
        maxPoints: existing.maxPoints,
        percent: existing.percent,
        passed: existing.passed,
        submittedAt: existing.submittedAt.toISOString(),
      });
      return;
    }
    if (input.answers.length !== quiz.questions.length) {
      throw new HttpError(422, 'INCOMPLETE_QUIZ', 'An answer is required for every question.');
    }
    const answerQuestionIds = input.answers.map((answer) => answer.questionId);
    if (new Set(answerQuestionIds).size !== answerQuestionIds.length) {
      throw new HttpError(422, 'INVALID_QUIZ_ANSWERS', 'Each question must be answered once.');
    }
    const answerByQuestion = new Map(input.answers.map((answer) => [answer.questionId, answer.optionId]));
    let scorePoints = 0;
    let maxPoints = 0;
    const answerRows: Array<{ questionId: string; selectedOptionId: string; awardedPoints: number }> = [];
    for (const question of quiz.questions) {
      const selectedOptionId = answerByQuestion.get(question.id);
      const selectedOption = question.options.find((option) => option.id === selectedOptionId);
      if (!selectedOption) throw new HttpError(422, 'INVALID_QUIZ_ANSWERS', 'Every selected option must belong to its question.');
      const correct = question.options.find((option) => option.isCorrect);
      if (!correct) throw new HttpError(422, 'QUIZ_NOT_READY', 'Quiz contains a question without a correct option.');
      const awardedPoints = selectedOption.id === correct.id ? question.points : 0;
      scorePoints += awardedPoints;
      maxPoints += question.points;
      answerRows.push({ questionId: question.id, selectedOptionId: selectedOption.id, awardedPoints });
    }
    if (answerQuestionIds.some((id) => !quiz.questions.some((question) => question.id === id))) {
      throw new HttpError(422, 'INVALID_QUIZ_ANSWERS', 'Answers must only reference questions in this quiz.');
    }
    const percent = Math.floor((scorePoints / maxPoints) * 100);
    let attempt;
    try {
      attempt = await deps.prisma.quizAttempt.create({
        data: {
          quizId,
          enrollmentId: enrollment.id,
          clientAttemptId: input.clientAttemptId,
          scorePoints,
          maxPoints,
          percent,
          passed: percent >= quiz.passPercent,
          answers: { create: answerRows },
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const replay = await deps.prisma.quizAttempt.findUnique({
          where: { enrollmentId_quizId_clientAttemptId: {
            enrollmentId: enrollment.id,
            quizId,
            clientAttemptId: input.clientAttemptId,
          } },
        });
        if (replay) {
          sendData(res, 201, {
            id: replay.id,
            scorePoints: replay.scorePoints,
            maxPoints: replay.maxPoints,
            percent: replay.percent,
            passed: replay.passed,
            submittedAt: replay.submittedAt.toISOString(),
          });
          return;
        }
      }
      throw error;
    }
    sendData(res, 201, {
      id: attempt.id,
      scorePoints: attempt.scorePoints,
      maxPoints: attempt.maxPoints,
      percent: attempt.percent,
      passed: attempt.passed,
      submittedAt: attempt.submittedAt.toISOString(),
    });
  }));

  api.get('/quizzes/:quizId/attempts', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const quizId = uuidParam(req.params.quizId, 'Quiz id');
    const user = requireRole(req, 'STUDENT');
    const quiz = await deps.prisma.quiz.findUnique({ where: { id: quizId }, select: { id: true, courseId: true } });
    if (!quiz) throw new HttpError(404, 'NOT_FOUND', 'Quiz not found.');
    const enrollment = await deps.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: user.id, courseId: quiz.courseId } },
      select: { id: true },
    });
    if (!enrollment) throw new HttpError(403, 'LEARNING_ACCESS_REQUIRED', 'Enrollment is required to view quiz attempts.');
    const items = await deps.prisma.quizAttempt.findMany({
      where: { quizId, enrollmentId: enrollment.id },
      select: { id: true, scorePoints: true, maxPoints: true, percent: true, passed: true, submittedAt: true },
      orderBy: [{ submittedAt: 'desc' }, { id: 'asc' }],
    });
    sendData(res, 200, { items: items.map((item) => ({ ...item, submittedAt: item.submittedAt.toISOString() })) });
  }));

  api.get('/courses/:courseId/live-classes', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const courseId = courseIdParam(req.params.courseId);
    await getCourseLearningAccess(deps, courseId, requiredIdentity(req));
    const liveClasses = await deps.prisma.liveClass.findMany({
      where: { courseId },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
    });
    sendData(res, 200, liveClasses.map(liveClassDto));
  }));

  api.post('/courses/:courseId/live-classes', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const courseId = courseIdParam(req.params.courseId);
    const user = requireRole(req, 'INSTRUCTOR');
    await requireCourseOwner(deps, courseId, user.id);
    const input = LiveClassCreateInputSchema.parse(req.body);
    const startsAt = new Date(input.startsAt);
    const endsAt = new Date(input.endsAt);
    if (endsAt.getTime() <= startsAt.getTime()) {
      throw new HttpError(422, 'INVALID_CLASS_WINDOW', 'Live class end time must be after its start time.');
    }
    const id = randomUUID();
    const liveClass = await deps.prisma.liveClass.create({
      data: {
        id,
        courseId,
        title: input.title,
        startsAt,
        endsAt,
        roomName: `learnix-${id}`,
      },
    });
    sendData(res, 201, liveClassDto(liveClass));
  }));

  api.post('/live-classes/:classId/token', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const classId = uuidParam(req.params.classId, 'Live class id');
    const user = requiredIdentity(req);
    const liveClass = await deps.prisma.liveClass.findUnique({
      where: { id: classId },
      include: { course: { select: { instructorId: true } } },
    });
    if (!liveClass) throw new HttpError(404, 'NOT_FOUND', 'Live class not found.');
    const isOwner = user.role === 'INSTRUCTOR' && liveClass.course.instructorId === user.id;
    const enrollment = user.role === 'STUDENT' ? await deps.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: user.id, courseId: liveClass.courseId } },
      select: { id: true },
    }) : null;
    if (!isOwner && !enrollment) throw new HttpError(403, 'LIVE_CLASS_ACCESS_REQUIRED', 'Course enrollment is required to join this class.');
    const now = Date.now();
    const joinStartsAt = liveClass.startsAt.getTime() - 10 * 60 * 1000;
    if (liveClass.status !== 'SCHEDULED' || now < joinStartsAt || now >= liveClass.endsAt.getTime()) {
      throw new HttpError(403, 'LIVE_CLASS_CLOSED', 'Live class is outside its join window.');
    }
    if (!deps.livekit) throw new HttpError(503, 'LIVEKIT_NOT_CONFIGURED', 'LiveKit is not configured for this environment.');
    const ttlSeconds = Math.min(600, Math.floor((liveClass.endsAt.getTime() - now) / 1000));
    const accessToken = new AccessToken(deps.livekit.apiKey, deps.livekit.apiSecret, {
      identity: user.id,
      name: user.name,
      ttl: ttlSeconds,
    });
    accessToken.addGrant({
      roomJoin: true,
      room: liveClass.roomName,
      canPublish: true,
      canPublishData: true,
      canSubscribe: true,
    });
    const token = await accessToken.toJwt();
    sendData(res, 200, {
      serverUrl: deps.livekit.serverUrl,
      token,
      expiresAt: new Date(now + ttlSeconds * 1000).toISOString(),
    });
  }));

  api.post('/live-classes/:classId/end', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const classId = uuidParam(req.params.classId, 'Live class id');
    const user = requireRole(req, 'INSTRUCTOR');
    const liveClass = await deps.prisma.liveClass.findUnique({
      where: { id: classId },
      include: { course: { select: { instructorId: true } } },
    });
    if (!liveClass) throw new HttpError(404, 'NOT_FOUND', 'Live class not found.');
    if (liveClass.course.instructorId !== user.id) throw new HttpError(403, 'FORBIDDEN', 'Only the course instructor can end this class.');
    const updated = await deps.prisma.liveClass.update({ where: { id: classId }, data: { status: 'ENDED' } });
    sendData(res, 200, liveClassDto(updated));
  }));

  api.post('/courses/:courseId/enroll', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const courseId = courseIdParam(req.params.courseId);
    const user = requireRole(req, 'STUDENT');
    const course = await deps.prisma.course.findUnique({ where: { id: courseId }, select: { id: true, status: true, priceCents: true } });
    if (!course || course.status !== 'PUBLISHED') throw new HttpError(404, 'NOT_FOUND', 'Published course not found.');
    if (course.priceCents !== 0) throw new HttpError(422, 'PAID_ENROLLMENT_REQUIRED', 'Paid courses must be purchased through checkout.');
    const record = await deps.prisma.enrollment.upsert({
      where: { userId_courseId: { userId: user.id, courseId } },
      create: { userId: user.id, courseId, source: 'FREE' },
      update: {},
      include: enrollmentInclude,
    });
    sendData(res, 201, await mapEnrollment(record));
  }));

  api.get('/me/enrollments', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const user = requireRole(req, 'STUDENT');
    const { page, pageSize } = PaginationQuerySchema.parse(req.query);
    const where = { userId: user.id };
    const [records, total] = await Promise.all([
      deps.prisma.enrollment.findMany({
        where,
        include: enrollmentInclude,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [{ enrolledAt: 'desc' }, { id: 'asc' }],
      }),
      deps.prisma.enrollment.count({ where }),
    ]);
    sendData(res, 200, {
      items: await Promise.all(records.map(mapEnrollment)),
      page,
      pageSize,
      total,
    });
  }));

  api.post('/courses/:courseId/certificate', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const courseId = courseIdParam(req.params.courseId);
    const user = requireRole(req, 'STUDENT');
    const enrollment = await deps.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: user.id, courseId } },
      include: enrollmentInclude,
    });
    if (!enrollment) throw new HttpError(403, 'LEARNING_ACCESS_REQUIRED', 'Enrollment is required for a certificate.');
    const metrics = await mapEnrollment(enrollment);
    if (!metrics.certificateEligible) throw new HttpError(422, 'CERTIFICATE_NOT_ELIGIBLE', 'Complete all required lessons and quizzes first.');
    let certificate = await deps.prisma.certificate.findUnique({
      where: { enrollmentId: enrollment.id },
      include: { enrollment: { select: { courseId: true } } },
    });
    if (!certificate) {
      try {
        certificate = await deps.prisma.certificate.create({
          data: {
            enrollmentId: enrollment.id,
            verificationCode: randomUUID().replace(/-/g, ''),
            studentName: user.name,
            courseTitle: enrollment.course.title,
          },
          include: { enrollment: { select: { courseId: true } } },
        });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
        certificate = await deps.prisma.certificate.findUnique({
          where: { enrollmentId: enrollment.id },
          include: { enrollment: { select: { courseId: true } } },
        });
        if (!certificate) throw error;
      }
    }
    sendData(res, 200, certificateDto(certificate));
  }));

  api.get('/me/certificates', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const user = requireRole(req, 'STUDENT');
    const { page, pageSize } = PaginationQuerySchema.parse(req.query);
    const where = { enrollment: { userId: user.id } };
    const [items, total] = await Promise.all([
      deps.prisma.certificate.findMany({
        where,
        include: { enrollment: { select: { courseId: true } } },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [{ issuedAt: 'desc' }, { id: 'asc' }],
      }),
      deps.prisma.certificate.count({ where }),
    ]);
    sendData(res, 200, { items: items.map(certificateDto), page, pageSize, total });
  }));

  api.get('/certificates/:id/pdf', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const id = uuidParam(req.params.id, 'Certificate id');
    const user = requiredIdentity(req);
    const certificate = await deps.prisma.certificate.findUnique({
      where: { id },
      include: { enrollment: { select: { userId: true } } },
    });
    if (!certificate) throw new HttpError(404, 'NOT_FOUND', 'Certificate not found.');
    if (certificate.enrollment.userId !== user.id && user.role !== 'ADMIN') {
      throw new HttpError(403, 'FORBIDDEN', 'Only the certificate owner can download it.');
    }
    const pdf = certificatePdf(certificate);
    res.status(200);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="learnix-certificate-${id}.pdf"`);
    res.setHeader('Content-Length', pdf.byteLength);
    res.end(pdf);
  }));

  api.get('/certificates/verify/:code', requireBff, asyncRoute(async (req, res) => {
    const code = req.params.code;
    if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{3,64}$/.test(code)) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Verification code is invalid.');
    }
    const certificate = await deps.prisma.certificate.findUnique({ where: { verificationCode: code } });
    if (!certificate) throw new HttpError(404, 'NOT_FOUND', 'Certificate not found.');
    sendData(res, 200, {
      valid: true,
      courseTitle: certificate.courseTitle,
      issuedAt: certificate.issuedAt.toISOString(),
    });
  }));

  api.get('/instructor/analytics', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const user = requireRole(req, 'INSTRUCTOR');
    const courses = await deps.prisma.course.findMany({
      where: { instructorId: user.id },
      select: {
        ...courseSummarySelect,
        _count: { select: { enrollments: true } },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    const courseIds = courses.map((course) => course.id);
    const [studentIds, completionCount, courseStats] = await Promise.all([
      courseIds.length ? deps.prisma.enrollment.findMany({
        where: { courseId: { in: courseIds } },
        select: { userId: true },
        distinct: ['userId'],
      }) : Promise.resolve([]),
      courseIds.length ? deps.prisma.certificate.count({ where: { enrollment: { courseId: { in: courseIds } } } }) : Promise.resolve(0),
      Promise.all(courses.map(async (course) => ({
        courseId: course.id,
        title: course.title,
        enrollments: course._count.enrollments,
        completions: await deps.prisma.certificate.count({ where: { enrollment: { courseId: course.id } } }),
      }))),
    ]);
    sendData(res, 200, {
      courseCount: courses.length,
      studentCount: studentIds.length,
      completionCount,
      courseStats,
    });
  }));

  api.get('/admin/courses', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    requireRole(req, 'ADMIN');
    const { page, pageSize } = PaginationQuerySchema.parse(req.query);
    const [items, total] = await Promise.all([
      deps.prisma.course.findMany({
        select: courseSummarySelect,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      }),
      deps.prisma.course.count(),
    ]);
    const names = await resolveInstructorNames(deps, items.map((course) => course.instructorId));
    sendData(res, 200, {
      items: items.map((course) => courseSummary(course, names.get(course.instructorId)!)),
      page,
      pageSize,
      total,
    });
  }));

  api.post('/admin/courses/:id/unpublish', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    const id = uuidParam(req.params.id, 'Course id');
    requireRole(req, 'ADMIN');
    const current = await deps.prisma.course.findUnique({ where: { id }, select: { id: true, instructorId: true } });
    if (!current) throw new HttpError(404, 'NOT_FOUND', 'Course not found.');
    const updated = await deps.prisma.course.update({ where: { id }, data: { status: 'DRAFT' }, select: courseSummarySelect });
    const names = await resolveInstructorNames(deps, [current.instructorId]);
    sendData(res, 200, courseSummary(updated, names.get(current.instructorId)!));
  }));

  api.get('/admin/analytics', requireBff, authenticatedUser, asyncRoute(async (req, res) => {
    requireRole(req, 'ADMIN');
    const [courses, enrollments] = await Promise.all([
      deps.prisma.course.count(),
      deps.prisma.enrollment.count(),
    ]);
    sendData(res, 200, { courses, enrollments });
  }));

  app.use('/api/v1', api);

  const internal = express.Router();
  internal.get('/lessons/:lessonId/access', requireInternalCaller(deps.auth, ['media']), asyncRoute(async (req, res) => {
    const lessonId = uuidParam(req.params.lessonId, 'Lesson id');
    const userIdValue = req.query.userId;
    const userId = typeof userIdValue === 'string' ? UuidSchema.parse(userIdValue) : null;
    if (!userId) throw new HttpError(400, 'VALIDATION_ERROR', 'A user UUID is required.');
    const lesson = await deps.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { section: { include: { course: { select: { id: true, instructorId: true } } } } },
    });
    if (!lesson) throw new HttpError(404, 'NOT_FOUND', 'Lesson not found.');
    const course = lesson.section.course;
    const canManage = course.instructorId === userId;
    const enrollment = canManage ? null : await deps.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId: course.id } },
      select: { id: true },
    });
    sendData(res, 200, {
      lessonId,
      courseId: course.id,
      instructorId: course.instructorId,
      canManage,
      canLearn: canManage || enrollment !== null,
      mediaAssetId: lesson.mediaAssetId,
    });
  }));
  internal.get('/courses/:courseId/purchase', requireInternalCaller(deps.auth, ['billing']), asyncRoute(async (req, res) => {
    const courseId = courseIdParam(req.params.courseId);
    const userIdValue = req.query.userId;
    const userId = typeof userIdValue === 'string' ? UuidSchema.parse(userIdValue) : null;
    if (!userId) throw new HttpError(400, 'VALIDATION_ERROR', 'A user UUID is required.');
    const course = await deps.prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, instructorId: true, title: true, priceCents: true, currency: true, status: true },
    });
    if (!course) throw new HttpError(404, 'NOT_FOUND', 'Course not found.');
    const enrollment = await deps.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
      select: { id: true },
    });
    sendData(res, 200, {
      courseId: course.id,
      instructorId: course.instructorId,
      title: course.title,
      priceCents: course.priceCents,
      currency: course.currency,
      published: course.status === 'PUBLISHED',
      alreadyEnrolled: enrollment !== null,
    });
  }));
  internal.post('/enrollments/grant', requireInternalCaller(deps.auth, ['billing']), asyncRoute(async (req, res) => {
    const input = z.object({ orderId: UuidSchema, userId: UuidSchema, courseId: UuidSchema }).strict().parse(req.body);
    const existingForOrder = await deps.prisma.enrollment.findUnique({ where: { billingOrderId: input.orderId } });
    if (existingForOrder) {
      if (existingForOrder.userId !== input.userId || existingForOrder.courseId !== input.courseId) {
        throw new HttpError(409, 'ORDER_ENROLLMENT_CONFLICT', 'Order is already linked to another enrollment.');
      }
      sendData(res, 200, { enrollmentId: existingForOrder.id });
      return;
    }
    const course = await deps.prisma.course.findUnique({ where: { id: input.courseId }, select: { id: true, status: true } });
    if (!course || course.status !== 'PUBLISHED') throw new HttpError(404, 'NOT_FOUND', 'Published course not found.');
    const existingForUser = await deps.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId: input.userId, courseId: input.courseId } },
    });
    if (existingForUser) throw new HttpError(409, 'ALREADY_ENROLLED', 'User already has an enrollment for this course.');
    try {
      const enrollment = await deps.prisma.enrollment.create({
        data: {
          userId: input.userId,
          courseId: input.courseId,
          billingOrderId: input.orderId,
          source: 'PAID',
        },
        select: { id: true },
      });
      sendData(res, 200, { enrollmentId: enrollment.id });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      const replay = await deps.prisma.enrollment.findUnique({ where: { billingOrderId: input.orderId } });
      if (replay && replay.userId === input.userId && replay.courseId === input.courseId) {
        sendData(res, 200, { enrollmentId: replay.id });
        return;
      }
      throw new HttpError(409, 'ALREADY_ENROLLED', 'A conflicting enrollment already exists for this course.');
    }
  }));
  app.use('/internal/v1', internal);

  addFinalErrorHandlers(app);
  return app;
}
