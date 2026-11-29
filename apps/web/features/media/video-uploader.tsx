'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Clock, FileVideo, Loader2, UploadCloud } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api/client';
import { queryKeys } from '@/lib/query/keys';
import { formatDurationSeconds } from '@/lib/utils/format';
import type { Asset, MediaUploadResponse } from '@/types/api';

const MAX_UPLOAD_BYTES = 104_857_600; // 100 MiB per API_CONTRACT / MediaUploadInputSchema

function putFileWithProgress(
  url: string,
  headers: Record<string, string>,
  file: File,
  onProgress: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url, true);
    for (const [key, value] of Object.entries(headers)) {
      xhr.setRequestHeader(key, value);
    }
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`Direct upload failed with HTTP ${xhr.status}.`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error during direct upload.'));
    xhr.send(file);
  });
}

export function VideoUploader({
  lessonId,
  currentAssetId,
  userId,
  onAssetReadyAttached,
}: {
  lessonId: string;
  currentAssetId: string | null | undefined;
  userId: string;
  onAssetReadyAttached: (assetId: string) => Promise<void>;
}) {
  const queryClient = useQueryClient();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadPhase, setUploadPhase] = useState<
    'idle' | 'requesting' | 'uploading' | 'completing' | 'done' | 'error'
  >('idle');
  const [uploadPercent, setUploadPercent] = useState(0);
  const [activeAssetId, setActiveAssetId] = useState<string | null>(currentAssetId ?? null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [attaching, setAttaching] = useState(false);

  const assetQuery = useQuery({
    queryKey: queryKeys.instructor.asset(userId, activeAssetId ?? 'none'),
    queryFn: () => apiFetch<Asset>(`/api/v1/media/assets/${activeAssetId}`),
    enabled: Boolean(activeAssetId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (!status || status === 'AWAITING_UPLOAD' || status === 'QUEUED' || status === 'PROCESSING') {
        return 2500;
      }
      return false;
    },
  });

  const handleFileChange = (file: File | null) => {
    setErrorMsg(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.type !== 'video/mp4' && !file.name.toLowerCase().endsWith('.mp4')) {
      setErrorMsg('Only MP4 video files (video/mp4) are supported.');
      setSelectedFile(null);
      return;
    }
    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      setErrorMsg('File size must be between 1 byte and 100 MiB.');
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
    setUploadPhase('idle');
    setUploadPercent(0);
  };

  const startUpload = async () => {
    if (!selectedFile) return;
    setErrorMsg(null);
    setUploadPhase('requesting');
    setUploadPercent(0);
    try {
      const init = await apiFetch<MediaUploadResponse>('/api/v1/media/uploads', {
        method: 'POST',
        body: {
          lessonId,
          mimeType: 'video/mp4',
          sizeBytes: selectedFile.size,
        },
      });
      setActiveAssetId(init.asset.id);
      setUploadPhase('uploading');

      await putFileWithProgress(init.uploadUrl, init.headers, selectedFile, (pct) => {
        setUploadPercent(pct);
      });

      setUploadPhase('completing');
      const completedAsset = await apiFetch<Asset>(
        `/api/v1/media/uploads/${init.asset.id}/complete`,
        {
          method: 'POST',
          body: {},
        },
      );
      queryClient.setQueryData(queryKeys.instructor.asset(userId, completedAsset.id), completedAsset);
      setUploadPhase('done');
      setSelectedFile(null);
    } catch (error) {
      setUploadPhase('error');
      setErrorMsg(error instanceof Error ? error.message : 'Video upload failed.');
    }
  };

  const asset = assetQuery.data;
  const isAttached = Boolean(asset && currentAssetId === asset.id);

  return (
    <div className="flex flex-col gap-md pt-md border-t border-border-muted">
      <div className="flex items-center justify-between">
        <span className="font-label text-label-md text-on-surface">
          Lesson video (MP4, max 100 MiB)
        </span>
        {asset ? (
          <span className="font-label text-label-sm text-muted-stone tabular-nums">
            Asset {asset.id.slice(0, 8)}… · {asset.status}
          </span>
        ) : null}
      </div>

      {/* File picker (Stitch Screen 32) */}
      <label className="p-lg rounded border border-dashed border-border-muted bg-background/40 hover:bg-background/80 cursor-pointer flex flex-col items-center gap-xs text-center transition-colors duration-state-change">
        <UploadCloud className="w-6 h-6 text-muted-stone" aria-hidden="true" />
        <span className="font-label text-label-md text-on-surface">
          {selectedFile ? selectedFile.name : 'Select an MP4 video file'}
        </span>
        <span className="font-body text-label-sm text-muted-stone tabular-nums">
          {selectedFile
            ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MiB selected`
            : 'MP4 only · Maximum 100 MiB'}
        </span>
        <input
          type="file"
          accept="video/mp4"
          className="sr-only"
          onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
        />
      </label>

      {selectedFile && uploadPhase === 'idle' ? (
        <div className="p-md rounded border border-border-muted bg-background/40 flex items-center justify-between gap-sm">
          <div className="flex items-center gap-sm min-w-0">
            <FileVideo className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
            <span className="font-body text-body-md text-on-surface truncate">
              {selectedFile.name}
            </span>
          </div>
          <Button size="sm" onClick={() => void startUpload()}>
            Upload video
          </Button>
        </div>
      ) : null}

      {uploadPhase === 'uploading' || uploadPhase === 'requesting' || uploadPhase === 'completing' ? (
        <div className="p-md rounded border border-border-muted bg-background/40 flex flex-col gap-xs">
          <div className="flex items-center justify-between font-label text-label-sm tabular-nums">
            <span className="text-on-surface">
              {uploadPhase === 'requesting'
                ? 'Requesting upload target...'
                : uploadPhase === 'completing'
                  ? 'Confirming upload & queuing transcode...'
                  : 'Uploading directly to storage...'}
            </span>
            <span className="text-primary">{uploadPercent}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-sage overflow-hidden">
            <div className="h-full bg-primary rounded-full" style={{ width: `${uploadPercent}%` }} />
          </div>
        </div>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          className="p-md rounded border border-error/30 bg-error-container text-on-error-container flex items-center gap-sm"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="font-body text-body-md">{errorMsg}</span>
        </div>
      ) : null}

      {/* Processing status banner */}
      {asset ? (
        <div className="flex flex-col gap-sm">
          {asset.status === 'QUEUED' || asset.status === 'AWAITING_UPLOAD' ? (
            <div className="p-md rounded border border-border-muted bg-background/40 flex items-center gap-sm">
              <Clock className="w-5 h-5 text-muted-stone shrink-0" aria-hidden="true" />
              <span className="font-body text-body-md text-on-surface">
                {asset.status === 'QUEUED'
                  ? 'Upload complete. Queued for HLS transcoding.'
                  : 'Awaiting source upload completion.'}
              </span>
            </div>
          ) : null}

          {asset.status === 'PROCESSING' ? (
            <div className="p-md rounded border border-warning/30 bg-warning-container text-on-warning-container flex items-center gap-sm">
              <Loader2 className="w-5 h-5 animate-spin shrink-0" aria-hidden="true" />
              <span className="font-body text-body-md">
                Preparing HLS video for playback. You can leave this page safely and return later.
              </span>
            </div>
          ) : null}

          {asset.status === 'READY' ? (
            <div className="p-md rounded border border-success/30 bg-success-container text-on-success-container flex flex-wrap items-center justify-between gap-sm">
              <span className="flex items-center gap-sm font-body text-body-md tabular-nums">
                <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>
                  Ready for student playback ({formatDurationSeconds(asset.durationSeconds)})
                </span>
              </span>
              {!isAttached ? (
                <Button
                  size="sm"
                  disabled={attaching}
                  onClick={async () => {
                    setAttaching(true);
                    try {
                      await onAssetReadyAttached(asset.id);
                    } finally {
                      setAttaching(false);
                    }
                  }}
                >
                  {attaching ? 'Attaching...' : 'Attach to lesson'}
                </Button>
              ) : (
                <span className="font-label text-label-sm">Attached to lesson</span>
              )}
            </div>
          ) : null}

          {asset.status === 'FAILED' ? (
            <div
              role="alert"
              className="p-md rounded border border-error/30 bg-error-container text-on-error-container flex items-center gap-sm"
            >
              <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span className="font-body text-body-md">
                Video processing failed{asset.errorCode ? ` (${asset.errorCode})` : ''}. Please
                select a valid MP4 file and upload again.
              </span>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
