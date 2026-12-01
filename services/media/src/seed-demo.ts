import 'dotenv/config';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, rm, stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import {
  assertDemoSeedSafe,
  assertDemoVerifySafe,
  DEMO_MEDIA_ASSETS,
  parseSeedCliFlags,
  type SeedCliFlags,
} from '@learnix/demo-fixtures';
import { PrismaClient } from '../generated/client/index.js';

const execFileAsync = promisify(execFile);

function storagePath(root: string, relativePath: string): string {
  const rootPath = resolve(root);
  const target = resolve(rootPath, relativePath);
  if (!target.startsWith(rootPath + sep)) {
    throw new Error(`Invalid media storage path: ${relativePath}`);
  }
  return target;
}

async function validateHlsOnDisk(
  localMediaDir: string,
  sourceKey: string,
  hlsPrefix: string,
  expectedSizeBytes?: number,
): Promise<{ valid: boolean; sourceSize: number }> {
  try {
    const sourceInfo = await stat(storagePath(localMediaDir, sourceKey));
    if (!sourceInfo.isFile() || sourceInfo.size <= 0) return { valid: false, sourceSize: 0 };
    if (expectedSizeBytes !== undefined && sourceInfo.size !== expectedSizeBytes) {
      return { valid: false, sourceSize: sourceInfo.size };
    }
    const manifestPath = storagePath(localMediaDir, `${hlsPrefix}/index.m3u8`);
    const manifest = await readFile(manifestPath, 'utf8');
    if (!manifest.startsWith('#EXTM3U')) return { valid: false, sourceSize: sourceInfo.size };

    const segments = manifest
      .split(/\r?\n/)
      .filter((line) => line.length > 0 && !line.startsWith('#'));
    if (segments.length === 0) return { valid: false, sourceSize: sourceInfo.size };

    for (const seg of segments) {
      if (!/^seg-\d{5}\.ts$/.test(seg)) return { valid: false, sourceSize: sourceInfo.size };
      const segInfo = await stat(storagePath(localMediaDir, `${hlsPrefix}/${seg}`));
      if (!segInfo.isFile() || segInfo.size <= 0) {
        return { valid: false, sourceSize: sourceInfo.size };
      }
    }
    return { valid: true, sourceSize: sourceInfo.size };
  } catch {
    return { valid: false, sourceSize: 0 };
  }
}

async function generateLocalSampleMedia(
  localMediaDir: string,
): Promise<{
  tmpDir: string;
  sourceMp4Path: string;
  hlsDir: string;
  segmentNames: string[];
  sizeBytes: number;
  durationSeconds: number;
}> {
  const tmpDir = storagePath(localMediaDir, `.demo-seed-tmp-${randomUUID()}`);
  const sourceMp4Path = resolve(tmpDir, 'sample.mp4');
  const hlsDir = resolve(tmpDir, 'hls');
  await mkdir(hlsDir, { recursive: true });

  try {
    await execFileAsync(
      'ffmpeg',
      [
        '-hide_banner',
        '-nostdin',
        '-y',
        '-f',
        'lavfi',
        '-i',
        'color=c=0x17483E:s=640x360:d=2:r=24',
        '-f',
        'lavfi',
        '-i',
        'anullsrc=r=44100:cl=stereo',
        '-t',
        '2',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-shortest',
        sourceMp4Path,
      ],
      { timeout: 60_000 },
    );

    const { stdout: probeOut } = await execFileAsync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        sourceMp4Path,
      ],
      { timeout: 30_000 },
    );
    const durationSeconds = Number(probeOut.trim());
    if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
      throw new Error('Generated demo MP4 produced invalid duration.');
    }

    const sourceInfo = await stat(sourceMp4Path);
    if (!sourceInfo.isFile() || sourceInfo.size <= 0) {
      throw new Error('Generated demo MP4 file is missing or empty.');
    }

    const manifestPath = resolve(hlsDir, 'index.m3u8');
    const segmentTemplate = resolve(hlsDir, 'seg-%05d.ts');
    await execFileAsync(
      'ffmpeg',
      [
        '-hide_banner',
        '-nostdin',
        '-y',
        '-i',
        sourceMp4Path,
        '-map',
        '0:v:0',
        '-map',
        '0:a:0?',
        '-vf',
        'scale=-2:480',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '128k',
        '-hls_time',
        '6',
        '-hls_playlist_type',
        'vod',
        '-hls_segment_filename',
        segmentTemplate,
        manifestPath,
      ],
      { timeout: 60_000 },
    );

    const segmentNames = (await readdir(hlsDir)).filter((name) => /^seg-\d{5}\.ts$/.test(name));
    if (segmentNames.length === 0) {
      throw new Error('FFmpeg did not generate any HLS segments for demo sample.');
    }

    return {
      tmpDir,
      sourceMp4Path,
      hlsDir,
      segmentNames,
      sizeBytes: sourceInfo.size,
      durationSeconds,
    };
  } catch (error) {
    await rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
    throw error;
  }
}

async function verifyMedia(prisma: PrismaClient, localMediaDir: string) {
  assertDemoVerifySafe('media');
  const assetIds = DEMO_MEDIA_ASSETS.map((a) => a.id);
  const [assets, uploadSessions, processingJobs] = await Promise.all([
    prisma.videoAsset.findMany({
      where: { id: { in: assetIds } },
      select: {
        id: true,
        lessonId: true,
        courseId: true,
        instructorId: true,
        sourceKey: true,
        hlsPrefix: true,
        status: true,
        sizeBytes: true,
        durationSeconds: true,
      },
    }),
    prisma.uploadSession.count({ where: { assetId: { in: assetIds } } }),
    prisma.processingJob.findMany({
      where: { assetId: { in: assetIds } },
      select: { assetId: true, status: true },
    }),
  ]);

  const diskResults = await Promise.all(
    assets.map(async (asset) => {
      if (asset.status !== 'READY') {
        return { id: asset.id, status: asset.status, filesValid: true };
      }
      if (!asset.hlsPrefix) {
        return { id: asset.id, status: asset.status, filesValid: false };
      }
      const check = await validateHlsOnDisk(
        localMediaDir,
        asset.sourceKey,
        asset.hlsPrefix,
        Number(asset.sizeBytes),
      );
      return { id: asset.id, status: asset.status, filesValid: check.valid };
    }),
  );

  return {
    service: 'media' as const,
    counts: {
      videoAssets: assets.length,
      readyAssets: assets.filter((a) => a.status === 'READY').length,
      awaitingUploadAssets: assets.filter((a) => a.status === 'AWAITING_UPLOAD').length,
      uploadSessions,
      processingJobs: processingJobs.length,
      pendingOrQueuedJobs: processingJobs.filter(
        (j) => j.status === 'PENDING' || j.status === 'QUEUED' || j.status === 'PROCESSING',
      ).length,
    },
    assets: assets.map((a) => ({
      id: a.id,
      lessonId: a.lessonId,
      courseId: a.courseId,
      instructorId: a.instructorId,
      status: a.status,
      hlsPrefix: a.hlsPrefix,
    })),
    diskResults,
  };
}

export async function runMediaDemoSeed(
  prisma: PrismaClient,
  flags: SeedCliFlags,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  const localMediaDir = env.LOCAL_MEDIA_DIR || '/var/lib/learnix/media';
  const storageMode = env.MEDIA_STORAGE || 'local';

  if (flags.verify) {
    const report = await verifyMedia(prisma, localMediaDir);
    console.log(JSON.stringify(report));
    return;
  }

  assertDemoSeedSafe('media', env);
  if (storageMode !== 'local') {
    throw new Error('Demo media seeding is restricted to MEDIA_STORAGE=local.');
  }

  const existingAssets = await prisma.videoAsset.findMany({
    where: { id: { in: DEMO_MEDIA_ASSETS.map((a) => a.id) } },
    select: { id: true, status: true, sourceKey: true, hlsPrefix: true, sizeBytes: true },
  });
  const existingById = new Map(existingAssets.map((a) => [a.id, a]));

  const missingAssets = DEMO_MEDIA_ASSETS.filter((asset) => !existingById.has(asset.id));
  const readyAssets = DEMO_MEDIA_ASSETS.filter((asset) => asset.status === 'READY');

  const assetsNeedingFiles: typeof readyAssets = [];
  for (const asset of readyAssets) {
    if (!asset.hlsPrefix) continue;
    const disk = await validateHlsOnDisk(localMediaDir, asset.sourceKey, asset.hlsPrefix);
    if (!disk.valid) {
      assetsNeedingFiles.push(asset);
    }
  }

  if (flags.dryRun) {
    console.log(
      `[media][dry-run] assetsToCreate=${missingAssets.length}, readyAssetsNeedingFiles=${assetsNeedingFiles.length}, existingAssets=${existingById.size}`,
    );
    return;
  }

  // Generate and copy real MP4 + HLS files BEFORE any DB READY writes
  const assetFileMeta = new Map<string, { sizeBytes: number; durationSeconds: number }>();
  if (assetsNeedingFiles.length > 0) {
    await mkdir(storagePath(localMediaDir, 'sources'), { recursive: true });
    const sample = await generateLocalSampleMedia(localMediaDir);
    try {
      for (const asset of assetsNeedingFiles) {
        if (!asset.hlsPrefix) continue;
        const targetMp4 = storagePath(localMediaDir, asset.sourceKey);
        const targetHlsDir = storagePath(localMediaDir, asset.hlsPrefix);
        await mkdir(targetHlsDir, { recursive: true });
        await copyFile(sample.sourceMp4Path, targetMp4);
        await copyFile(resolve(sample.hlsDir, 'index.m3u8'), resolve(targetHlsDir, 'index.m3u8'));
        for (const seg of sample.segmentNames) {
          await copyFile(resolve(sample.hlsDir, seg), resolve(targetHlsDir, seg));
        }
        const verified = await validateHlsOnDisk(
          localMediaDir,
          asset.sourceKey,
          asset.hlsPrefix,
          sample.sizeBytes,
        );
        if (!verified.valid) {
          throw new Error(`Failed to verify HLS files on disk for asset ${asset.id}.`);
        }
        assetFileMeta.set(asset.id, {
          sizeBytes: sample.sizeBytes,
          durationSeconds: sample.durationSeconds,
        });
      }
    } finally {
      await rm(sample.tmpDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  // Read existing valid disk size/duration for any READY assets whose files already existed
  for (const asset of readyAssets) {
    if (assetFileMeta.has(asset.id) || !asset.hlsPrefix) continue;
    const verified = await validateHlsOnDisk(localMediaDir, asset.sourceKey, asset.hlsPrefix);
    if (!verified.valid) {
      throw new Error(`Required media files missing on disk for READY asset ${asset.id}.`);
    }
    assetFileMeta.set(asset.id, {
      sizeBytes: verified.sourceSize,
      durationSeconds: 2.0,
    });
  }

  let createdAssets = 0;
  let createdSessions = 0;
  let createdJobs = 0;

  await prisma.$transaction(async (tx) => {
    for (const asset of missingAssets) {
      const isReady = asset.status === 'READY';
      const fileMeta = assetFileMeta.get(asset.id);
      if (isReady && (!fileMeta || !asset.hlsPrefix)) {
        throw new Error(`Refusing to mark asset ${asset.id} READY without verified local HLS files.`);
      }

      await tx.videoAsset.create({
        data: {
          id: asset.id,
          lessonId: asset.lessonId,
          instructorId: asset.instructorId,
          courseId: asset.courseId,
          sourceKey: asset.sourceKey,
          status: asset.status,
          mimeType: asset.mimeType,
          sizeBytes: BigInt(isReady ? fileMeta!.sizeBytes : 1024 * 1024),
          durationSeconds: isReady ? fileMeta!.durationSeconds : null,
          hlsPrefix: isReady ? asset.hlsPrefix : null,
          errorCode: null,
        },
      });
      createdAssets += 1;

      await tx.uploadSession.create({
        data: {
          id: asset.uploadSessionId,
          assetId: asset.id,
          expiresAt: new Date(Date.UTC(2026, 10, 15, 12, 0, 0)),
          completedAt: isReady ? new Date(Date.UTC(2026, 10, 15, 11, 50, 0)) : null,
          uploadTokenHash: null,
        },
      });
      createdSessions += 1;

      if (isReady && asset.processingJobId && asset.processingJobKey) {
        await tx.processingJob.create({
          data: {
            id: asset.processingJobId,
            assetId: asset.id,
            jobKey: asset.processingJobKey,
            status: 'SUCCEEDED',
            attempts: 1,
            lastError: null,
          },
        });
        createdJobs += 1;
      }
    }
  });

  console.log(
    `[media] Seed complete: createdAssets=${createdAssets}, createdSessions=${createdSessions}, createdJobs=${createdJobs}, skippedExisting=${DEMO_MEDIA_ASSETS.length - missingAssets.length}`,
  );
}

async function main(): Promise<void> {
  const flags = parseSeedCliFlags();
  const prisma = new PrismaClient();
  try {
    await runMediaDemoSeed(prisma, flags);
  } finally {
    await prisma.$disconnect();
  }
}

const isCliEntry =
  Boolean(process.argv[1]) && pathToFileURL(resolve(process.argv[1]!)).href === import.meta.url;

if (isCliEntry) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Media demo seed failed.');
    process.exitCode = 1;
  });
}
