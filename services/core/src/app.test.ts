import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { PrismaClient } from '../generated/client/index.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createCoreApp } from './app.js';
import type { ServiceAuthConfig } from '@learnix/service-kit';

const bffKey = 'b'.repeat(32);
const serviceKey = 'c'.repeat(32);
const courseId = 'a2222222-2222-4222-8222-222222222222';
const studentId = 'b2222222-2222-4222-8222-222222222222';
const otherStudentId = 'c2222222-2222-4222-8222-222222222222';
const instructorId = 'd2222222-2222-4222-8222-222222222222';
const user = {
  id: studentId,
  email: 'student@example.test',
  name: 'Test Student',
  role: 'STUDENT' as const,
  active: true,
};

describe('Core catalog and free enrollment', () => {
  let baseUrl: string;
  let server: ReturnType<ReturnType<typeof createCoreApp>['listen']>;
  let coursePrice = 0;
  let persistedEnrollment: Record<string, unknown> | null = null;
  const courseFindMany = vi.fn();
  const enrollmentUpsert = vi.fn();
  const enrollmentFindMany = vi.fn();
  const fetcher: typeof fetch = async (input) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith('/sessions/introspect')) {
      return Response.json({ data: { active: true, user } });
    }
    if (url.pathname.endsWith('/users/resolve')) {
      return Response.json({ data: { items: [{ id: instructorId, name: 'Course Instructor' }] } });
    }
    return new Response('not found', { status: 404 });
  };
  const auth: ServiceAuthConfig = {
    serviceId: 'core',
    bffServiceKey: bffKey,
    serviceKey,
    serviceKeys: { core: serviceKey, media: 'm'.repeat(32), billing: 'l'.repeat(32) },
    identityApiUrl: 'http://identity.test',
    appOrigin: 'http://localhost:3000',
    fetcher,
  };

  beforeAll(async () => {
    const courseRecord = {
      id: courseId,
      instructorId,
      title: 'Persisted Course',
      slug: 'persisted-course',
      description: 'A published course from the database',
      thumbnailUrl: null,
      priceCents: 0,
      currency: 'USD',
      status: 'PUBLISHED',
      sections: [{ _count: { lessons: 0 } }],
    };
    courseFindMany.mockResolvedValue([courseRecord]);
    const enrollmentRecord = (data: Record<string, unknown>) => ({
      id: 'e2222222-2222-4222-8222-222222222222',
      userId: data.userId,
      courseId: data.courseId,
      source: data.source ?? 'FREE',
      enrolledAt: new Date('2026-01-01T00:00:00.000Z'),
      course: { sections: [], quizzes: [] },
      progress: [],
      quizAttempts: [],
    });
    enrollmentUpsert.mockImplementation(async ({ create }: { create: Record<string, unknown> }) => {
      persistedEnrollment = enrollmentRecord(create);
      return persistedEnrollment;
    });
    enrollmentFindMany.mockImplementation(async ({ where }: { where: { userId: string } }) => {
      if (persistedEnrollment && persistedEnrollment.userId === where.userId) return [persistedEnrollment];
      return [];
    });

    const prisma = {
      course: {
        findMany: courseFindMany,
        count: vi.fn().mockResolvedValue(1),
        findUnique: vi.fn().mockImplementation(async ({ select }: { select?: { priceCents?: boolean } }) => ({
          id: courseId,
          status: 'PUBLISHED',
          priceCents: coursePrice,
          ...(select?.priceCents ? {} : { instructorId, title: 'Persisted Course' }),
        })),
      },
      enrollment: {
        upsert: enrollmentUpsert,
        findMany: enrollmentFindMany,
        count: vi.fn().mockImplementation(async ({ where }: { where: { userId: string } }) =>
          persistedEnrollment?.userId === where.userId ? 1 : 0),
      },
      $queryRaw: vi.fn(),
    } as unknown as PrismaClient;

    const app = createCoreApp({ prisma, auth, mediaApiUrl: 'http://media.test', fetcher });
    server = app.listen(0);
    await once(server, 'listening');
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    server.close();
    await once(server, 'close');
  });

  it('requires trusted BFF credentials for the public catalog', async () => {
    const response = await fetch(`${baseUrl}/api/v1/courses`);
    expect(response.status).toBe(401);
    expect(courseFindMany).not.toHaveBeenCalled();
  });

  it('returns only published catalog records with resolved instructor details', async () => {
    const response = await fetch(`${baseUrl}/api/v1/courses`, {
      headers: { 'x-service-id': 'bff', 'x-service-key': bffKey },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      data: {
        items: [{ id: courseId, title: 'Persisted Course', instructorName: 'Course Instructor' }],
        page: 1,
        total: 1,
      },
    });
    expect(courseFindMany.mock.calls[0]?.[0].where).toMatchObject({ status: 'PUBLISHED' });
  });

  it('persists a free enrollment for the introspected user and returns only that user enrollment', async () => {
    const enroll = await fetch(`${baseUrl}/api/v1/courses/${courseId}/enroll`, {
      method: 'POST',
      headers: {
        authorization: 'Bearer access-token',
        'content-type': 'application/json',
        'origin': 'http://localhost:3000',
        'x-service-id': 'bff',
        'x-service-key': bffKey,
      },
      body: JSON.stringify({ userId: otherStudentId }),
    });
    expect(enroll.status).toBe(201);
    expect(enrollmentUpsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId_courseId: { userId: studentId, courseId } },
      create: { userId: studentId, courseId, source: 'FREE' },
    }));

    const list = await fetch(`${baseUrl}/api/v1/me/enrollments`, {
      headers: {
        authorization: 'Bearer access-token',
        'x-service-id': 'bff',
        'x-service-key': bffKey,
      },
    });
    expect(list.status).toBe(200);
    expect(await list.json()).toMatchObject({ data: { items: [{ userId: studentId, source: 'FREE' }], total: 1 } });
    expect(enrollmentFindMany.mock.calls[0]?.[0].where).toEqual({ userId: studentId });
  });

  it('rejects paid enrollments without writing enrollment state', async () => {
    coursePrice = 1500;
    const writesBefore = enrollmentUpsert.mock.calls.length;
    const response = await fetch(`${baseUrl}/api/v1/courses/${courseId}/enroll`, {
      method: 'POST',
      headers: {
        authorization: 'Bearer access-token',
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        'x-service-id': 'bff',
        'x-service-key': bffKey,
      },
      body: '{}',
    });
    expect(response.status).toBe(422);
    expect(enrollmentUpsert).toHaveBeenCalledTimes(writesBefore);
  });
});
