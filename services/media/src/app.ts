import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import { basename, resolve, sep } from 'node:path';
import { pipeline, Transform } from 'node:stream';
import { promisify } from 'node:util';
import express, { type Express, type Request } from 'express';
import {
  AssetSchema,
  MediaUploadInputSchema,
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
} from '@learnix/service-kit';
import { PrismaClient } from '../generated/client/index.js';
import type { MediaConfig } from './config.js';

const pipelineAsync = promisify(pipeline);

export interface MediaQueuePort {
  add(name: string, data: { assetId: string }, options: {
    jobId: string;
    attempts: number;
    backoff: { type: 'exponential'; delay: number };
  }): Promise<unknown>;
  getJob(jobId: string): Promise<unknown | undefined>;
}

export type MediaDependencies = {
  prisma: PrismaClient;
  config: MediaConfig;
  queue: MediaQueuePort;
  fetcher?: typeof fetch;
  checkReadiness?: () => Promise<void>;
};

type LessonAccess = {
  lessonId: string;
  courseId: string;
  instructorId: string;
  canManage: boolean;
  canLearn: boolean;
  mediaAssetId: string | null;
};

function requiredIdentity(req: Request) {
  if (!req.authenticatedUser) throw new HttpError(401, 'INVALID_ACCESS_TOKEN', 'Authentication is required.');
  return req.authenticatedUser;
}

function uuidParam(value: string | string[] | undefined, label: string): string {
  if (typeof value !== 'string' || !UuidSchema.safeParse(value).success) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${label} must be a UUID.`);
  }
  return value;
}

function assetDto(asset: {
  id: string;
  lessonId: string;
  courseId: string;
  status: 'AWAITING_UPLOAD' | 'QUEUED' | 'PROCESSING' | 'READY' | 'FAILED';
  mimeType: string;
  sizeBytes: bigint;
  durationSeconds: number | null;
  errorCode: string | null;
}) {
  return AssetSchema.parse({
    id: asset.id,
    lessonId: asset.lessonId,
    courseId: asset.courseId,
    status: asset.status,
    mimeType: asset.mimeType,
    sizeBytes: Number(asset.sizeBytes),
    durationSeconds: asset.durationSeconds,
    errorCode: asset.errorCode,
  });
}

function storagePath(root: string, relativePath: string): string {
  const rootPath = resolve(root);
  const target = resolve(rootPath, relativePath);
  if (!target.startsWith(rootPath + sep)) throw new HttpError(400, 'INVALID_STORAGE_PATH', 'Invalid media storage path.');
  return target;
}

function hashUploadToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function compareHex(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left, 'hex');
  const rightBytes = Buffer.from(right, 'hex');
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
}

function setDirectCors(req: Request, res: express.Response, allowedOrigin: string): void {
  const origin = req.header('origin');
  if (origin && origin !== allowedOrigin) throw new HttpError(403, 'ORIGIN_NOT_ALLOWED', 'Request origin is not allowed.');
  if (origin === allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Vary', 'Origin');
  }
}

async function getLessonAccess(
  deps: MediaDependencies,
  lessonId: string,
  userId: string,
): Promise<LessonAccess> {
  const url = new URL(`/internal/v1/lessons/${lessonId}/access`, deps.config.coreApiUrl);
  url.searchParams.set('userId', userId);
  let response: Response;
  try {
    response = await (deps.fetcher ?? deps.config.auth.fetcher ?? fetch)(url, {
      headers: {
        'x-service-id': 'media',
        'x-service-key': deps.config.auth.serviceKey,
      },
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new HttpError(503, 'CORE_UNAVAILABLE', 'Core service is temporarily unavailable.');
  }
  const payload = await response.json().catch(() => null) as unknown;
  if (!response.ok) {
    if (response.status === 404) throw new HttpError(404, 'LESSON_NOT_FOUND', 'Lesson not found.');
    throw new HttpError(503, 'CORE_UNAVAILABLE', 'Core service is temporarily unavailable.');
  }
  const data = typeof payload === 'object' && payload !== null && 'data' in payload ? payload.data : null;
  if (
    typeof data !== 'object' || data === null ||
    !('lessonId' in data) || typeof data.lessonId !== 'string' ||
    !('courseId' in data) || typeof data.courseId !== 'string' ||
    !('instructorId' in data) || typeof data.instructorId !== 'string' ||
    !('canManage' in data) || typeof data.canManage !== 'boolean' ||
    !('canLearn' in data) || typeof data.canLearn !== 'boolean' ||
    !('mediaAssetId' in data) || (data.mediaAssetId !== null && typeof data.mediaAssetId !== 'string')
  ) throw new HttpError(503, 'CORE_UNAVAILABLE', 'Core service returned an invalid response.');
  return data as LessonAccess;
}

async function requireAssetAccess(
  deps: MediaDependencies,
  asset: { id: string; lessonId: string; courseId: string; instructorId: string },
  user: ReturnType<typeof requiredIdentity>,
  allowAdmin: boolean,
): Promise<LessonAccess | null> {
  if (allowAdmin && user.role === 'ADMIN') return null;
  const access = await getLessonAccess(deps, asset.lessonId, user.id);
  if (
    access.courseId !== asset.courseId || access.instructorId !== asset.instructorId ||
    (!access.canManage && !access.canLearn)
  ) throw new HttpError(403, 'MEDIA_ACCESS_DENIED', 'You do not have access to this media asset.');
  return access;
}

function segmentSignature(secret: string, assetId: string, segment: string, expires: number): string {
  return createHmac('sha256', secret).update(`${assetId}:${segment}:${expires}`).digest('hex');
}

function signedSegmentUrl(config: MediaConfig, assetId: string, segment: string, expires: number): string {
  const signature = segmentSignature(config.localSigningSecret, assetId, segment, expires);
  return `${config.mediaPublicUrl}/local/stream/${assetId}/${segment}?expires=${expires}&signature=${signature}`;
}

export async function requeuePendingMediaJobs(deps: MediaDependencies): Promise<void> {
  const pending = await deps.prisma.processingJob.findMany({
    where: { status: { in: ['PENDING', 'QUEUED'] } },
    orderBy: { createdAt: 'asc' },
    take: 25,
    select: { assetId: true, jobKey: true, status: true },
  });
  for (const record of pending) {
    if (await deps.queue.getJob(record.jobKey)) continue;
    await deps.queue.add('transcode', { assetId: record.assetId }, {
      jobId: record.jobKey,
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
    });
    await deps.prisma.processingJob.updateMany({
      where: { assetId: record.assetId, status: 'PENDING' },
      data: { status: 'QUEUED' },
    });
  }
}

export function createMediaApp(deps: MediaDependencies): Express {
  const app = createApiApp();
  addHealthRoutes(app, async () => {
    if (deps.checkReadiness) await deps.checkReadiness();
    else await deps.prisma.$queryRaw`SELECT 1`;
  });

  app.options('/local/uploads/:uploadId', (req, res, next) => {
    try {
      const origin = req.header('origin');
      if (!origin || origin !== deps.config.auth.appOrigin) {
        throw new HttpError(403, 'ORIGIN_NOT_ALLOWED', 'Request origin is not allowed.');
      }
      setDirectCors(req, res, deps.config.auth.appOrigin);
      res.setHeader('Access-Control-Allow-Methods', 'PUT, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Max-Age', '600');
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  app.put('/local/uploads/:uploadId', asyncRoute(async (req, res) => {
    setDirectCors(req, res, deps.config.auth.appOrigin);
    if (deps.config.storageMode !== 'local') throw new HttpError(503, 'STORAGE_MODE_UNAVAILABLE', 'Local uploads are not enabled.');
    if (req.header('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'video/mp4') {
      throw new HttpError(400, 'INVALID_MEDIA_TYPE', 'Upload content type must be video/mp4.');
    }
    const uploadId = uuidParam(req.params.uploadId, 'Upload id');
    const authorization = req.header('authorization')?.match(/^Bearer ([^\s]+)$/i);
    if (!authorization?.[1]) throw new HttpError(401, 'UPLOAD_TOKEN_REQUIRED', 'A scoped upload token is required.');
    const tokenHash = hashUploadToken(authorization[1]);
    const session = await deps.prisma.uploadSession.findUnique({
      where: { id: uploadId },
      include: { asset: true },
    });
    if (!session || session.expiresAt.getTime() <= Date.now() || session.completedAt) {
      throw new HttpError(401, 'UPLOAD_SESSION_EXPIRED', 'Upload session is invalid or expired.');
    }
    const claim = await deps.prisma.uploadSession.updateMany({
      where: {
        id: uploadId,
        expiresAt: { gt: new Date() },
        completedAt: null,
        uploadTokenHash: tokenHash,
      },
      data: { uploadTokenHash: null },
    });
    if (claim.count !== 1) throw new HttpError(401, 'UPLOAD_TOKEN_INVALID', 'Upload token is invalid or already used.');

    const expectedKey = `sources/${session.assetId}.mp4`;
    if (session.asset.sourceKey !== expectedKey || session.asset.sizeBytes > BigInt(deps.config.maxUploadBytes)) {
      throw new HttpError(400, 'INVALID_UPLOAD_SESSION', 'Upload session data is invalid.');
    }
    const targetPath = storagePath(deps.config.localMediaDir, expectedKey);
    const parentPath = storagePath(deps.config.localMediaDir, 'sources');
    const temporaryPath = storagePath(deps.config.localMediaDir, `sources/${session.assetId}.${randomUUID()}.part`);
    await mkdir(parentPath, { recursive: true });
    let bytes = 0;
    const limiter = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        bytes += chunk.length;
        if (bytes > deps.config.maxUploadBytes || bytes > Number(session.asset.sizeBytes)) {
          callback(new HttpError(413, 'UPLOAD_TOO_LARGE', 'Uploaded file exceeds its declared size limit.'));
          return;
        }
        callback(null, chunk);
      },
    });
    try {
      await pipelineAsync(req, limiter, createWriteStream(temporaryPath, { flags: 'wx' }));
      const contentLength = req.header('content-length');
      if (bytes !== Number(session.asset.sizeBytes) || (contentLength && Number(contentLength) !== bytes)) {
        throw new HttpError(422, 'UPLOAD_SIZE_MISMATCH', 'Uploaded file size does not match the initialized upload.');
      }
      await rename(temporaryPath, targetPath);
      await deps.prisma.uploadSession.update({
        where: { id: uploadId },
        data: { completedAt: new Date(), uploadTokenHash: null },
      });
      res.status(204).end();
    } catch (error) {
      await rm(temporaryPath, { force: true }).catch(() => undefined);
      await rm(targetPath, { force: true }).catch(() => undefined);
      await deps.prisma.uploadSession.updateMany({
        where: { id: uploadId, completedAt: null, uploadTokenHash: null, expiresAt: { gt: new Date() } },
        data: { uploadTokenHash: tokenHash },
      }).catch(() => undefined);
      throw error;
    }
  }));

  app.get('/local/stream/:assetId/:segment', asyncRoute(async (req, res) => {
    setDirectCors(req, res, deps.config.auth.appOrigin);
    if (deps.config.storageMode !== 'local') throw new HttpError(503, 'STORAGE_MODE_UNAVAILABLE', 'Local playback is not enabled.');
    const assetId = uuidParam(req.params.assetId, 'Asset id');
    const segment = req.params.segment;
    const expiresValue = req.query.expires;
    const signature = req.query.signature;
    if (
      typeof segment !== 'string' || !/^seg-\d{5}\.ts$/.test(segment) ||
      typeof expiresValue !== 'string' || !/^\d{10}$/.test(expiresValue) ||
      typeof signature !== 'string' || !/^[a-f0-9]{64}$/.test(signature)
    ) throw new HttpError(400, 'VALIDATION_ERROR', 'Stream URL is invalid.');
    const expires = Number(expiresValue);
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (expires < nowSeconds || expires > nowSeconds + 1800) throw new HttpError(403, 'PLAYBACK_URL_EXPIRED', 'Playback link has expired.');
    const expected = segmentSignature(deps.config.localSigningSecret, assetId, segment, expires);
    if (!compareHex(signature, expected)) throw new HttpError(403, 'PLAYBACK_URL_INVALID', 'Playback link is invalid.');
    const asset = await deps.prisma.videoAsset.findUnique({ where: { id: assetId }, select: { id: true, status: true, hlsPrefix: true } });
    if (!asset || asset.status !== 'READY' || !asset.hlsPrefix) throw new HttpError(404, 'NOT_FOUND', 'Media segment not found.');
    const target = storagePath(deps.config.localMediaDir, `${asset.hlsPrefix}/${basename(segment)}`);
    let info;
    try { info = await stat(target); } catch { throw new HttpError(404, 'NOT_FOUND', 'Media segment not found.'); }
    if (!info.isFile()) throw new HttpError(404, 'NOT_FOUND', 'Media segment not found.');
    res.status(200);
    res.setHeader('Content-Type', 'video/mp2t');
    res.setHeader('Content-Length', info.size);
    createReadStream(target).on('error', (error) => {
      if (!res.headersSent) res.status(500).end();
      else res.destroy(error);
    }).pipe(res);
  }));

  const api = express.Router();
  const requireBff = requireBffCaller(deps.config.auth);
  const requireUser = requireCurrentUser(deps.config.auth);
  api.post('/media/uploads', requireBff, requireUser, asyncRoute(async (req, res) => {
    if (deps.config.storageMode !== 'local') throw new HttpError(503, 'STORAGE_MODE_UNAVAILABLE', 'This Media service build supports local storage only.');
    const user = requiredIdentity(req);
    if (user.role !== 'INSTRUCTOR') throw new HttpError(403, 'FORBIDDEN', 'Instructor access is required to upload media.');
    const input = MediaUploadInputSchema.parse(req.body);
    if (input.sizeBytes > deps.config.maxUploadBytes) throw new HttpError(413, 'UPLOAD_TOO_LARGE', 'Upload exceeds the configured size limit.');
    const lesson = await getLessonAccess(deps, input.lessonId, user.id);
    if (!lesson.canManage || lesson.instructorId !== user.id) throw new HttpError(403, 'LESSON_OWNER_REQUIRED', 'Only the course instructor can upload lesson media.');
    const assetId = randomUUID();
    const uploadId = randomUUID();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000);
    const uploadToken = randomBytes(32).toString('base64url');
    const asset = await deps.prisma.$transaction(async (tx) => {
      const createdAsset = await tx.videoAsset.create({
        data: {
          id: assetId,
          lessonId: input.lessonId,
          instructorId: user.id,
          courseId: lesson.courseId,
          sourceKey: `sources/${assetId}.mp4`,
          mimeType: input.mimeType,
          sizeBytes: BigInt(input.sizeBytes),
        },
      });
      await tx.uploadSession.create({
        data: {
          id: uploadId,
          assetId,
          expiresAt,
          uploadTokenHash: hashUploadToken(uploadToken),
        },
      });
      return createdAsset;
    });
    const uploadUrl = new URL(`/local/uploads/${uploadId}`, deps.config.mediaPublicUrl).toString();
    sendData(res, 201, {
      asset: assetDto(asset),
      uploadUrl,
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${uploadToken}`,
        'Content-Type': input.mimeType,
      },
      expiresAt: expiresAt.toISOString(),
    });
  }));

  api.post('/media/uploads/:assetId/complete', requireBff, requireUser, asyncRoute(async (req, res) => {
    const assetId = uuidParam(req.params.assetId, 'Asset id');
    const user = requiredIdentity(req);
    const asset = await deps.prisma.videoAsset.findUnique({ where: { id: assetId } });
    if (!asset) throw new HttpError(404, 'NOT_FOUND', 'Media asset not found.');
    if (asset.instructorId !== user.id) throw new HttpError(403, 'FORBIDDEN', 'Only the uploading instructor can complete this upload.');
    if (asset.status !== 'AWAITING_UPLOAD') {
      sendData(res, 202, assetDto(asset));
      return;
    }
    const session = await deps.prisma.uploadSession.findFirst({
      where: { assetId, completedAt: { not: null } },
      orderBy: { createdAt: 'desc' },
    });
    if (!session) throw new HttpError(422, 'UPLOAD_INCOMPLETE', 'Upload bytes have not been confirmed.');
    const expectedKey = `sources/${assetId}.mp4`;
    if (asset.sourceKey !== expectedKey) throw new HttpError(500, 'INVALID_STORAGE_PATH', 'Media source path is invalid.');
    const source = storagePath(deps.config.localMediaDir, expectedKey);
    let info;
    try { info = await stat(source); } catch { throw new HttpError(422, 'UPLOAD_INCOMPLETE', 'Uploaded source file is missing.'); }
    if (!info.isFile() || info.size !== Number(asset.sizeBytes)) {
      throw new HttpError(422, 'UPLOAD_SIZE_MISMATCH', 'Uploaded source file does not match its declared size.');
    }
    await deps.prisma.$transaction(async (tx) => {
      await tx.videoAsset.update({ where: { id: assetId }, data: { status: 'QUEUED', errorCode: null } });
      await tx.processingJob.upsert({
        where: { jobKey: assetId },
        create: { assetId, jobKey: assetId, status: 'PENDING' },
        update: { status: 'PENDING', lastError: null },
      });
    });
    try {
      await deps.queue.add('transcode', { assetId }, {
        jobId: assetId,
        attempts: 3,
        backoff: { type: 'exponential', delay: 1000 },
      });
      await deps.prisma.processingJob.updateMany({
        where: { assetId, status: 'PENDING' },
        data: { status: 'QUEUED' },
      });
    } catch {
      // The pending database record is the durable intent. The recovery scan dispatches it.
    }
    const current = await deps.prisma.videoAsset.findUnique({ where: { id: assetId } });
    sendData(res, 202, assetDto(current ?? { ...asset, status: 'QUEUED' }));
  }));

  api.get('/media/assets/:assetId', requireBff, requireUser, asyncRoute(async (req, res) => {
    const assetId = uuidParam(req.params.assetId, 'Asset id');
    const user = requiredIdentity(req);
    const asset = await deps.prisma.videoAsset.findUnique({ where: { id: assetId } });
    if (!asset) throw new HttpError(404, 'NOT_FOUND', 'Media asset not found.');
    await requireAssetAccess(deps, asset, user, true);
    sendData(res, 200, assetDto(asset));
  }));

  api.get('/media/assets/:assetId/playback', requireBff, requireUser, asyncRoute(async (req, res) => {
    const assetId = uuidParam(req.params.assetId, 'Asset id');
    const user = requiredIdentity(req);
    const asset = await deps.prisma.videoAsset.findUnique({ where: { id: assetId } });
    if (!asset) throw new HttpError(404, 'NOT_FOUND', 'Media asset not found.');
    const access = await requireAssetAccess(deps, asset, user, false);
    if (!access || access.mediaAssetId !== asset.id) throw new HttpError(403, 'MEDIA_ACCESS_DENIED', 'This media asset is not attached to the authorized lesson.');
    if (asset.status !== 'READY' || !asset.hlsPrefix) throw new HttpError(409, 'MEDIA_NOT_READY', 'Media is not ready for playback.');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    sendData(res, 200, {
      manifestUrl: `${deps.config.auth.appOrigin}/api/v1/media/assets/${asset.id}/manifest`,
      expiresAt: expiresAt.toISOString(),
    });
  }));

  api.get('/media/assets/:assetId/manifest', requireBff, requireUser, asyncRoute(async (req, res) => {
    const assetId = uuidParam(req.params.assetId, 'Asset id');
    const user = requiredIdentity(req);
    if (deps.config.storageMode !== 'local') throw new HttpError(503, 'STORAGE_MODE_UNAVAILABLE', 'Cloud manifest delivery is not available in this service build.');
    const asset = await deps.prisma.videoAsset.findUnique({ where: { id: assetId } });
    if (!asset) throw new HttpError(404, 'NOT_FOUND', 'Media asset not found.');
    const access = await requireAssetAccess(deps, asset, user, false);
    if (!access || access.mediaAssetId !== asset.id) throw new HttpError(403, 'MEDIA_ACCESS_DENIED', 'This media asset is not attached to the authorized lesson.');
    if (asset.status !== 'READY' || !asset.hlsPrefix) throw new HttpError(409, 'MEDIA_NOT_READY', 'Media is not ready for playback.');
    const manifestPath = storagePath(deps.config.localMediaDir, `${asset.hlsPrefix}/index.m3u8`);
    let manifest: string;
    try { manifest = await (await import('node:fs/promises')).readFile(manifestPath, 'utf8'); }
    catch { throw new HttpError(503, 'MEDIA_OUTPUT_UNAVAILABLE', 'Media manifest is temporarily unavailable.'); }
    if (!manifest.startsWith('#EXTM3U')) throw new HttpError(503, 'MEDIA_OUTPUT_INVALID', 'Media manifest is invalid.');
    const expires = Math.floor(Date.now() / 1000) + 1800;
    const rewritten = manifest.split(/\r?\n/).map((line) => {
      if (!line || line.startsWith('#')) return line;
      if (!/^seg-\d{5}\.ts$/.test(line)) throw new HttpError(503, 'MEDIA_OUTPUT_INVALID', 'Media manifest contains an invalid segment reference.');
      return signedSegmentUrl(deps.config, asset.id, line, expires);
    }).join('\n');
    res.status(200);
    res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(rewritten);
  }));

  app.use('/api/v1', api);

  const internal = express.Router();
  internal.get('/assets/:id/internal-status', requireInternalCaller(deps.config.auth, ['core']), asyncRoute(async (req, res) => {
    const id = uuidParam(req.params.id, 'Asset id');
    const asset = await deps.prisma.videoAsset.findUnique({
      where: { id },
      select: { id: true, lessonId: true, courseId: true, instructorId: true, status: true },
    });
    if (!asset) throw new HttpError(404, 'NOT_FOUND', 'Media asset not found.');
    sendData(res, 200, {
      assetId: asset.id,
      lessonId: asset.lessonId,
      courseId: asset.courseId,
      instructorId: asset.instructorId,
      status: asset.status,
    });
  }));
  app.use('/internal/v1', internal);

  addFinalErrorHandlers(app);
  return app;
}
