-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "AssetStatus" AS ENUM ('AWAITING_UPLOAD', 'QUEUED', 'PROCESSING', 'READY', 'FAILED');

-- CreateEnum
CREATE TYPE "ProcessingJobStatus" AS ENUM ('PENDING', 'QUEUED', 'PROCESSING', 'SUCCEEDED', 'FAILED');

-- CreateTable
CREATE TABLE "video_assets" (
    "id" UUID NOT NULL,
    "lessonId" UUID NOT NULL,
    "instructorId" UUID NOT NULL,
    "courseId" UUID NOT NULL,
    "sourceKey" VARCHAR(512) NOT NULL,
    "status" "AssetStatus" NOT NULL DEFAULT 'AWAITING_UPLOAD',
    "mimeType" VARCHAR(127) NOT NULL,
    "sizeBytes" BIGINT NOT NULL,
    "durationSeconds" DOUBLE PRECISION,
    "hlsPrefix" VARCHAR(512),
    "errorCode" VARCHAR(80),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "video_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "upload_sessions" (
    "id" UUID NOT NULL,
    "assetId" UUID NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "completedAt" TIMESTAMPTZ(6),
    "uploadTokenHash" CHAR(64),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "upload_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "processing_jobs" (
    "id" UUID NOT NULL,
    "assetId" UUID NOT NULL,
    "jobKey" VARCHAR(128) NOT NULL,
    "status" "ProcessingJobStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" VARCHAR(512),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "processing_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "video_assets_sourceKey_key" ON "video_assets"("sourceKey");

-- CreateIndex
CREATE INDEX "video_assets_lessonId_status_idx" ON "video_assets"("lessonId", "status");

-- CreateIndex
CREATE INDEX "video_assets_courseId_idx" ON "video_assets"("courseId");

-- CreateIndex
CREATE INDEX "upload_sessions_assetId_expiresAt_idx" ON "upload_sessions"("assetId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "processing_jobs_jobKey_key" ON "processing_jobs"("jobKey");

-- CreateIndex
CREATE INDEX "processing_jobs_status_createdAt_idx" ON "processing_jobs"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "upload_sessions" ADD CONSTRAINT "upload_sessions_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "video_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "processing_jobs" ADD CONSTRAINT "processing_jobs_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "video_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "video_assets" ADD CONSTRAINT "video_assets_size_positive_check" CHECK ("sizeBytes" > 0);
ALTER TABLE "video_assets" ADD CONSTRAINT "video_assets_duration_nonnegative_check" CHECK ("durationSeconds" IS NULL OR "durationSeconds" >= 0);
ALTER TABLE "processing_jobs" ADD CONSTRAINT "processing_jobs_attempts_nonnegative_check" CHECK ("attempts" >= 0);
