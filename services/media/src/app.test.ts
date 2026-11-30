import { once } from 'node:events';
import { createHash } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { PrismaClient } from '../generated/client/index.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ServiceAuthConfig } from '@learnix/service-kit';
import { createMediaApp } from './app.js';
import type { MediaConfig } from './config.js';

const bffKey = 'b'.repeat(32);
const mediaKey = 'm'.repeat(32);
const instructorId = 'd2222222-2222-4222-8222-222222222222';
const lessonId = 'a2222222-2222-4222-8222-222222222222';
const courseId = 'c2222222-2222-4222-8222-222222222222';
const user = {
  id: instructorId,
  email: 'instructor@example.test',
  name: 'Test Instructor',
  role: 'INSTRUCTOR' as const,
  active: true,
};

describe('Media upload initialization', () => {
  let baseUrl: string;
  let server: ReturnType<ReturnType<typeof createMediaApp>['listen']>;
  const assetCreate = vi.fn();
  const sessionCreate = vi.fn();
  const fetcher: typeof fetch = async (input) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith('/sessions/introspect')) {
      return Response.json({ data: { active: true, user } });
    }
    if (url.pathname.endsWith(`/lessons/${lessonId}/access`)) {
      return Response.json({ data: {
        lessonId,
        courseId,
        instructorId,
        canManage: true,
        canLearn: true,
        mediaAssetId: null,
      } });
    }
    return new Response('not found', { status: 404 });
  };
  const auth: ServiceAuthConfig = {
    serviceId: 'media',
    bffServiceKey: bffKey,
    serviceKey: mediaKey,
    serviceKeys: { core: 'c'.repeat(32), media: mediaKey, billing: 'l'.repeat(32) },
    identityApiUrl: 'http://identity.test',
    appOrigin: 'http://localhost:3000',
    fetcher,
  };
  const config: MediaConfig = {
    port: 8002,
    databaseUrl: 'postgresql://test:test@localhost:5432/learnix_media',
    redisUrl: 'redis://localhost:6379',
    coreApiUrl: 'http://core.test',
    mediaPublicUrl: 'http://media.test',
    storageMode: 'local',
    localMediaDir: 'D:/temp/learnix-media-test',
    localSigningSecret: 's'.repeat(40),
    maxUploadBytes: 104_857_600,
    auth,
  };

  beforeAll(async () => {
    const tx = {
      videoAsset: {
        create: assetCreate.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
          id: data.id,
          lessonId: data.lessonId,
          courseId: data.courseId,
          status: 'AWAITING_UPLOAD',
          mimeType: data.mimeType,
          sizeBytes: data.sizeBytes,
          durationSeconds: null,
          errorCode: null,
        })),
      },
      uploadSession: {
        create: sessionCreate.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => data),
      },
    };
    const prisma = {
      $transaction: vi.fn(async (callback: (value: typeof tx) => Promise<unknown>) => callback(tx)),
      $queryRaw: vi.fn(),
    } as unknown as PrismaClient;
    const app = createMediaApp({
      prisma,
      config,
      queue: { add: vi.fn(), getJob: vi.fn() },
      fetcher,
    });
    server = app.listen(0);
    await once(server, 'listening');
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    server.close();
    await once(server, 'close');
  });

  it('rejects uploads without BFF credentials before touching persistence', async () => {
    const response = await fetch(`${baseUrl}/api/v1/media/uploads`, { method: 'POST' });
    expect(response.status).toBe(401);
    expect(assetCreate).not.toHaveBeenCalled();
  });

  it('creates an owned upload asset and stores only a hash of the direct upload token', async () => {
    const response = await fetch(`${baseUrl}/api/v1/media/uploads`, {
      method: 'POST',
      headers: {
        authorization: 'Bearer access-token',
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        'x-service-id': 'bff',
        'x-service-key': bffKey,
      },
      body: JSON.stringify({ lessonId, mimeType: 'video/mp4', sizeBytes: 4 }),
    });
    expect(response.status).toBe(201);
    const payload = await response.json() as {
      data: { asset: { id: string; status: string }; uploadUrl: string; headers: { Authorization: string } };
    };
    expect(payload.data.asset).toMatchObject({ lessonId, courseId, status: 'AWAITING_UPLOAD' });
    expect(payload.data.uploadUrl).toContain('/local/uploads/');
    const token = payload.data.headers.Authorization.replace(/^Bearer /, '');
    const storedHash = sessionCreate.mock.calls[0]?.[0].data.uploadTokenHash as string;
    expect(token.length).toBeGreaterThan(32);
    expect(storedHash).toBe(createHash('sha256').update(token).digest('hex'));
    expect(storedHash).not.toBe(token);
    expect(assetCreate.mock.calls[0]?.[0].data).toMatchObject({ lessonId, instructorId, courseId, sourceKey: expect.stringMatching(/^sources\/.+\.mp4$/) });
  });
});
