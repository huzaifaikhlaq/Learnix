'use client';

import { useQuery } from '@tanstack/react-query';
import Hls from 'hls.js';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiFetch, ApiClientError } from '@/lib/api/client';
import type { PlaybackResponse } from '@/types/api';

export function HlsVideoPlayer({
  assetId,
  title,
  userId,
}: {
  assetId: string;
  title: string;
  userId: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playerError, setPlayerError] = useState<string | null>(null);

  const playbackQuery = useQuery({
    queryKey: ['media', 'playback', userId, assetId],
    queryFn: () => apiFetch<PlaybackResponse>(`/api/v1/media/assets/${assetId}/playback`),
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    const manifestUrl = playbackQuery.data?.manifestUrl;
    const video = videoRef.current;
    if (!manifestUrl || !video) return;

    setPlayerError(null);
    let hls: Hls | null = null;

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = manifestUrl;
    } else if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
      });
      hls.loadSource(manifestUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          setPlayerError('Video stream playback failed. Refresh the stream link to retry.');
        }
      });
    } else {
      setPlayerError('Your browser does not support HLS video playback.');
    }

    return () => {
      if (hls) {
        hls.destroy();
      }
      video.removeAttribute('src');
      video.load();
    };
  }, [playbackQuery.data?.manifestUrl, assetId]);

  if (playbackQuery.isLoading) {
    return (
      <div className="aspect-video w-full bg-stage text-on-stage flex flex-col items-center justify-center gap-sm">
        <Loader2 className="w-6 h-6 animate-spin text-sage" aria-hidden="true" />
        <span className="font-label text-label-md text-on-stage-surface">
          Loading secure video stream...
        </span>
      </div>
    );
  }

  if (playbackQuery.isError) {
    const err = playbackQuery.error;
    const msg =
      err instanceof ApiClientError
        ? err.message
        : 'Unable to authorize video playback.';
    return (
      <div className="aspect-video w-full bg-stage text-on-stage flex flex-col items-center justify-center gap-md p-lg text-center">
        <AlertCircle className="w-7 h-7 text-error" aria-hidden="true" />
        <p className="font-body text-body-md text-on-stage-surface max-w-md">{msg}</p>
        <Button variant="secondary" size="sm" onClick={() => void playbackQuery.refetch()}>
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          <span>Retry playback</span>
        </Button>
      </div>
    );
  }

  if (playerError) {
    return (
      <div className="aspect-video w-full bg-stage text-on-stage flex flex-col items-center justify-center gap-md p-lg text-center">
        <AlertCircle className="w-7 h-7 text-error" aria-hidden="true" />
        <p className="font-body text-body-md text-on-stage-surface max-w-md">{playerError}</p>
        <Button variant="secondary" size="sm" onClick={() => void playbackQuery.refetch()}>
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          <span>Reload stream</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="aspect-video w-full bg-stage relative">
      <video
        ref={videoRef}
        controls
        playsInline
        preload="metadata"
        aria-label={title}
        className="w-full h-full object-contain bg-stage"
      />
    </div>
  );
}
