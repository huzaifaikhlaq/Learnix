import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { Worker, type ConnectionOptions } from 'bullmq';
import { PrismaClient } from '../generated/client/index.js';
import type { MediaConfig } from './config.js';

const QUEUE_NAME = 'learnix-media-transcode';
const MAX_DURATION_SECONDS = 600;

function storagePath(root: string, relativePath: string): string {
  const rootPath = resolve(root);
  const target = resolve(rootPath, relativePath);
  if (!target.startsWith(rootPath + sep)) throw new Error('INVALID_STORAGE_PATH');
  return target;
}

function runCommand(command: string, args: string[], timeoutMs: number, captureStdout = false): Promise<string> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
    let stdout = '';
    const timeout = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('MEDIA_PROCESS_TIMEOUT'));
    }, timeoutMs);
    if (captureStdout) {
      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk: string) => {
        if (stdout.length < 4096) stdout += chunk;
      });
    }
    child.once('error', () => {
      clearTimeout(timeout);
      reject(new Error('MEDIA_PROCESS_UNAVAILABLE'));
    });
    child.once('close', (code) => {
      clearTimeout(timeout);
      if (code !== 0) {
        reject(new Error('MEDIA_PROCESS_FAILED'));
        return;
      }
      resolvePromise(stdout.trim());
    });
  });
}

async function transcode(prisma: PrismaClient, config: MediaConfig, assetId: string): Promise<void> {
  const asset = await prisma.videoAsset.findUnique({ where: { id: assetId } });
  if (!asset) throw new Error('MEDIA_ASSET_NOT_FOUND');
  if (asset.status === 'READY' && asset.hlsPrefix) return;
  const expectedSourceKey = `sources/${asset.id}.mp4`;
  if (asset.sourceKey !== expectedSourceKey) throw new Error('INVALID_STORAGE_PATH');
  const sourcePath = storagePath(config.localMediaDir, expectedSourceKey);
  const sourceInfo = await stat(sourcePath).catch(() => null);
  if (!sourceInfo?.isFile() || sourceInfo.size !== Number(asset.sizeBytes)) throw new Error('INVALID_SOURCE_FILE');

  const durationText = await runCommand('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    sourcePath,
  ], 30_000, true);
  const durationSeconds = Number(durationText);
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) throw new Error('INVALID_VIDEO_DURATION');
  if (durationSeconds > MAX_DURATION_SECONDS) throw new Error('VIDEO_TOO_LONG');

  const temporaryRelative = `.processing/${asset.id}-${randomUUID()}`;
  const temporaryPath = storagePath(config.localMediaDir, temporaryRelative);
  await mkdir(temporaryPath, { recursive: true });
  try {
    const manifestPath = storagePath(config.localMediaDir, `${temporaryRelative}/index.m3u8`);
    const segmentTemplate = storagePath(config.localMediaDir, `${temporaryRelative}/seg-%05d.ts`);
    await runCommand('ffmpeg', [
      '-hide_banner', '-nostdin', '-y',
      '-i', sourcePath,
      '-map', '0:v:0',
      '-map', '0:a:0?',
      '-vf', 'scale=-2:480',
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '128k',
      '-hls_time', '6',
      '-hls_playlist_type', 'vod',
      '-hls_segment_filename', segmentTemplate,
      manifestPath,
    ], 10 * 60 * 1000);

    const manifest = await readFile(manifestPath, 'utf8');
    const segmentNames = (await readdir(temporaryPath)).filter((name) => /^seg-\d{5}\.ts$/.test(name));
    if (!manifest.startsWith('#EXTM3U') || segmentNames.length === 0) throw new Error('INVALID_HLS_OUTPUT');
    const referencedSegments = manifest.split(/\r?\n/).filter((line) => line && !line.startsWith('#'));
    if (
      referencedSegments.length !== segmentNames.length ||
      referencedSegments.some((name) => !/^seg-\d{5}\.ts$/.test(name) || !segmentNames.includes(name))
    ) throw new Error('INVALID_HLS_OUTPUT');
    for (const name of segmentNames) {
      const info = await stat(storagePath(config.localMediaDir, `${temporaryRelative}/${name}`));
      if (!info.isFile() || info.size === 0) throw new Error('INVALID_HLS_OUTPUT');
    }

    const outputRelative = `hls/${asset.id}/${randomUUID()}`;
    const outputPath = storagePath(config.localMediaDir, outputRelative);
    await mkdir(dirname(outputPath), { recursive: true });
    await rename(temporaryPath, outputPath);
    await prisma.$transaction([
      prisma.videoAsset.update({
        where: { id: asset.id },
        data: {
          status: 'READY',
          durationSeconds,
          hlsPrefix: outputRelative,
          errorCode: null,
        },
      }),
      prisma.processingJob.update({
        where: { jobKey: asset.id },
        data: { status: 'SUCCEEDED', lastError: null },
      }),
    ]);
  } finally {
    await rm(temporaryPath, { recursive: true, force: true });
  }
}

export function createRedisConnectionOptions(redisUrl: string): ConnectionOptions {
  const url = new URL(redisUrl);
  const database = url.pathname.length > 1 ? Number(url.pathname.slice(1)) : undefined;
  return {
    host: url.hostname,
    port: Number(url.port || (url.protocol === 'rediss:' ? 6380 : 6379)),
    ...(url.username ? { username: decodeURIComponent(url.username) } : {}),
    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
    ...(database !== undefined && Number.isInteger(database) ? { db: database } : {}),
    ...(url.protocol === 'rediss:' ? { tls: {} } : {}),
  };
}

export function createMediaWorker(prisma: PrismaClient, config: MediaConfig): Worker<{ assetId: string }> {
  const worker = new Worker<{ assetId: string }>(
    QUEUE_NAME,
    async (job) => {
      const { assetId } = job.data;
      await prisma.$transaction([
        prisma.videoAsset.updateMany({
          where: { id: assetId, status: { in: ['QUEUED', 'PROCESSING'] } },
          data: { status: 'PROCESSING', errorCode: null },
        }),
        prisma.processingJob.updateMany({
          where: { assetId, status: { in: ['PENDING', 'QUEUED', 'PROCESSING'] } },
          data: { status: 'PROCESSING', attempts: { increment: 1 }, lastError: null },
        }),
      ]);
      await transcode(prisma, config, assetId);
    },
    { connection: createRedisConnectionOptions(config.redisUrl), concurrency: 1 },
  );

  worker.on('failed', (job) => {
    if (!job) return;
    const terminal = job.attemptsMade >= (job.opts.attempts ?? 1);
    void prisma.$transaction([
      prisma.videoAsset.updateMany({
        where: { id: job.data.assetId, status: { not: 'READY' } },
        data: terminal ? { status: 'FAILED', errorCode: 'TRANSCODE_FAILED' } : { status: 'QUEUED' },
      }),
      prisma.processingJob.updateMany({
        where: { assetId: job.data.assetId, status: { not: 'SUCCEEDED' } },
        data: terminal
          ? { status: 'FAILED', lastError: 'TRANSCODE_FAILED' }
          : { status: 'QUEUED', lastError: 'TRANSCODE_RETRY' },
      }),
    ]).catch(() => {
      console.error('Media worker could not persist a failed-job status.');
    });
  });
  worker.on('error', () => console.error('Media worker connection error.'));
  return worker;
}

export { QUEUE_NAME };
