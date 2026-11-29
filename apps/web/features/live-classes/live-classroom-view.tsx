'use client';

import {
  isTrackReference,
  LiveKitRoom,
  RoomAudioRenderer,
  useChat,
  useConnectionState,
  useLocalParticipant,
  useParticipants,
  useTracks,
  VideoTrack,
} from '@livekit/components-react';
import { ConnectionState, Track } from 'livekit-client';
import {
  AlertCircle,
  ArrowLeft,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  PanelRightClose,
  PanelRightOpen,
  PhoneOff,
  Send,
  Users,
  Video,
  VideoOff,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ErrorBanner } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api/client';
import { getInitials } from '@/lib/utils/format';
import { useAuth } from '@/providers/auth-provider';
import type { LiveClass, LiveClassTokenResponse } from '@/types/api';

function formatMessageTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

function ActiveClassroomStage({
  classId,
  userRole,
  onLeave,
  onEndClassError,
}: {
  classId: string;
  userRole: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN';
  onLeave: () => void;
  onEndClassError: (err: unknown) => void;
}) {
  const connectionState = useConnectionState();
  const participants = useParticipants();
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled } =
    useLocalParticipant();
  const { chatMessages, send, isSending } = useChat();

  const tracks = useTracks(
    [
      { source: Track.Source.ScreenShare, withPlaceholder: false },
      { source: Track.Source.Camera, withPlaceholder: true },
    ],
    { onlySubscribed: false },
  );

  const [chatOpen, setChatOpen] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [endingClass, setEndingClass] = useState(false);

  const screenShareTrack = tracks.find(
    (t) => t.source === Track.Source.ScreenShare && isTrackReference(t),
  );
  const cameraTracks = tracks.filter((t) => t.source === Track.Source.Camera);

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    setChatInput('');
    await send(trimmed);
  };

  const handleEndClass = async () => {
    setEndingClass(true);
    try {
      await apiFetch<LiveClass>(`/api/v1/live-classes/${classId}/end`, {
        method: 'POST',
        body: {},
      });
      onLeave();
    } catch (error) {
      onEndClassError(error);
    } finally {
      setEndingClass(false);
    }
  };

  const connLabel =
    connectionState === ConnectionState.Connected
      ? 'Connected'
      : connectionState === ConnectionState.Reconnecting
        ? 'Reconnecting'
        : 'Connecting';

  return (
    <div className="min-h-screen flex flex-col bg-stage text-on-stage">
      {/* Classroom Header (Stitch Screen 19) */}
      <header className="bg-stage-surface border-b border-on-stage/10 px-md sm:px-lg h-14 flex items-center justify-between gap-md">
        <div className="flex items-center gap-sm min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              connectionState === ConnectionState.Connected ? 'bg-success' : 'bg-warning'
            }`}
          />
          <span className="font-headline text-title-md text-on-stage truncate">
            Live Classroom ({classId.slice(0, 8)}…)
          </span>
        </div>

        <div className="flex items-center gap-sm shrink-0">
          <span className="font-label text-label-sm bg-sage text-on-sage px-sm py-xs rounded">
            {connLabel}
          </span>
          <span className="inline-flex items-center gap-xs px-sm py-xs rounded border border-on-stage/20 text-on-stage-surface font-label text-label-sm tabular-nums">
            <Users className="w-4 h-4" aria-hidden="true" />
            <span>{participants.length}</span>
          </span>
          {!chatOpen ? (
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              aria-label="Open chat"
              className="p-xs rounded border border-on-stage/20 text-on-stage-surface hover:bg-stage"
            >
              <PanelRightOpen className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        <main
          className={`${chatOpen ? 'lg:col-span-9' : 'lg:col-span-12'} p-md flex flex-col justify-between gap-md`}
        >
          {/* Screen share / Primary Stage */}
          {screenShareTrack && isTrackReference(screenShareTrack) ? (
            <div className="aspect-video w-full rounded-lg bg-stage-surface border border-on-stage/10 overflow-hidden relative">
              <VideoTrack trackRef={screenShareTrack} className="w-full h-full object-contain" />
              <span className="absolute bottom-3 left-3 px-sm py-xs rounded bg-stage/80 font-label text-label-sm text-on-stage">
                {screenShareTrack.participant.name || screenShareTrack.participant.identity} (Screen)
              </span>
            </div>
          ) : null}

          {/* Participant Grid */}
          <div
            className={`grid gap-sm ${
              cameraTracks.length <= 1
                ? 'grid-cols-1 max-w-4xl mx-auto w-full'
                : cameraTracks.length <= 4
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
            }`}
          >
            {cameraTracks.map((trackRef) => {
              const displayName =
                trackRef.participant.name || trackRef.participant.identity || 'Participant';
              const hasVideo = isTrackReference(trackRef) && !trackRef.publication.isMuted;

              return (
                <div
                  key={trackRef.participant.sid}
                  className="aspect-video rounded-lg bg-stage-surface border border-on-stage/10 flex items-center justify-center relative overflow-hidden"
                >
                  {hasVideo && isTrackReference(trackRef) ? (
                    <VideoTrack trackRef={trackRef} className="w-full h-full object-cover" />
                  ) : (
                    <span className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-lg">
                      {getInitials(displayName)}
                    </span>
                  )}
                  <span className="absolute bottom-2 left-2 px-xs py-0.5 rounded bg-stage/80 font-label text-label-sm text-on-stage-surface">
                    {displayName}
                    {trackRef.participant.isLocal ? ' (You)' : ''}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Classroom Controls */}
          <div className="flex flex-wrap items-center justify-center gap-md py-sm">
            <button
              type="button"
              onClick={() => void localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)}
              className="inline-flex items-center gap-xs px-md py-sm min-h-[40px] rounded bg-stage-surface border border-on-stage/20 text-on-stage hover:bg-primary font-label text-label-md"
            >
              {isMicrophoneEnabled ? (
                <Mic className="w-4 h-4" aria-hidden="true" />
              ) : (
                <MicOff className="w-4 h-4 text-error" aria-hidden="true" />
              )}
              <span>{isMicrophoneEnabled ? 'Mute' : 'Unmute'}</span>
            </button>

            <button
              type="button"
              onClick={() => void localParticipant.setCameraEnabled(!isCameraEnabled)}
              className="inline-flex items-center gap-xs px-md py-sm min-h-[40px] rounded bg-stage-surface border border-on-stage/20 text-on-stage hover:bg-primary font-label text-label-md"
            >
              {isCameraEnabled ? (
                <Video className="w-4 h-4" aria-hidden="true" />
              ) : (
                <VideoOff className="w-4 h-4 text-error" aria-hidden="true" />
              )}
              <span>{isCameraEnabled ? 'Stop video' : 'Start video'}</span>
            </button>

            <button
              type="button"
              onClick={() => void localParticipant.setScreenShareEnabled(!isScreenShareEnabled)}
              className="inline-flex items-center gap-xs px-md py-sm min-h-[40px] rounded bg-stage-surface border border-on-stage/20 text-on-stage hover:bg-primary font-label text-label-md"
            >
              {isScreenShareEnabled ? (
                <MonitorOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Monitor className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{isScreenShareEnabled ? 'Stop sharing' : 'Share screen'}</span>
            </button>

            <button
              type="button"
              onClick={onLeave}
              className="inline-flex items-center gap-xs px-md py-sm min-h-[40px] rounded bg-error text-on-error hover:bg-error/90 font-label text-label-md"
            >
              <PhoneOff className="w-4 h-4" aria-hidden="true" />
              <span>Leave classroom</span>
            </button>

            {userRole === 'INSTRUCTOR' || userRole === 'ADMIN' ? (
              <button
                type="button"
                disabled={endingClass}
                onClick={() => void handleEndClass()}
                className="inline-flex items-center gap-xs px-md py-sm min-h-[40px] rounded border border-error text-error hover:bg-error-container font-label text-label-md"
              >
                <span>{endingClass ? 'Ending...' : 'End class'}</span>
              </button>
            ) : null}
          </div>
        </main>

        {/* Ephemeral Live Chat Panel */}
        {chatOpen ? (
          <aside className="lg:col-span-3 bg-stage-surface border-t lg:border-t-0 lg:border-l border-on-stage/10 flex flex-col justify-between max-h-[calc(100vh-3.5rem)]">
            <div className="px-md py-sm border-b border-on-stage/10 flex items-center justify-between">
              <h2 className="font-headline text-title-md text-on-stage">Live chat (ephemeral)</h2>
              <button
                type="button"
                aria-label="Collapse chat"
                onClick={() => setChatOpen(false)}
                className="text-on-stage-surface hover:text-on-stage"
              >
                <PanelRightClose className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 p-md flex flex-col gap-md overflow-y-auto">
              {chatMessages.length === 0 ? (
                <p className="font-body text-body-md text-on-stage-surface/60">
                  Messages sent here are live only and are not persisted after the session ends.
                </p>
              ) : (
                chatMessages.map((msg) => (
                  <div key={msg.id} className="flex flex-col gap-xs">
                    <span className="font-label text-label-sm text-sage tabular-nums">
                      {msg.from?.name || msg.from?.identity || 'Participant'} ·{' '}
                      {formatMessageTime(msg.timestamp)}
                    </span>
                    <p className="font-body text-body-md text-on-stage-surface break-words">
                      {msg.message}
                    </p>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={(e) => void handleSendChat(e)}
              className="p-md border-t border-on-stage/10 flex items-center gap-sm"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Send a message..."
                className="flex-1 min-h-10 px-sm py-xs rounded bg-stage text-on-stage placeholder:text-on-stage-surface/50 border border-on-stage/20 text-body-md focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <button
                type="submit"
                disabled={isSending || !chatInput.trim()}
                aria-label="Send message"
                className="p-sm rounded bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-50"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </aside>
        ) : null}
      </div>

      <RoomAudioRenderer />
    </div>
  );
}

export function LiveClassroomView({ classId }: { classId: string }) {
  const router = useRouter();
  const { user } = useAuth();
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<unknown>(null);
  const [joining, setJoining] = useState(false);
  const [credentials, setCredentials] = useState<LiveClassTokenResponse | null>(null);

  useEffect(() => {
    if (credentials) return;
    let stream: MediaStream | null = null;
    let active = true;

    const startPreview = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        return;
      }
      if (!camEnabled && !micEnabled) {
        if (previewVideoRef.current) previewVideoRef.current.srcObject = null;
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: camEnabled,
          audio: micEnabled,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        setDeviceError(null);
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = camEnabled ? stream : null;
        }
      } catch (err) {
        setDeviceError(
          err instanceof Error
            ? err.message
            : 'Camera or microphone permission was denied.',
        );
      }
    };

    void startPreview();

    return () => {
      active = false;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [camEnabled, micEnabled, credentials]);

  if (!user) return null;

  const backHref = user.role === 'INSTRUCTOR' ? '/instructor/classes' : '/student';

  const handleJoin = async () => {
    setJoinError(null);
    setJoining(true);
    try {
      const tokenResp = await apiFetch<LiveClassTokenResponse>(
        `/api/v1/live-classes/${classId}/token`,
        {
          method: 'POST',
          body: {},
        },
      );
      setCredentials(tokenResp);
    } catch (err) {
      setJoinError(err);
    } finally {
      setJoining(false);
    }
  };

  if (credentials) {
    return (
      <LiveKitRoom
        serverUrl={credentials.serverUrl}
        token={credentials.token}
        connect
        audio={micEnabled}
        video={camEnabled}
        onDisconnected={() => {
          setCredentials(null);
        }}
      >
        <ActiveClassroomStage
          classId={classId}
          userRole={user.role}
          onLeave={() => {
            setCredentials(null);
            router.push(backHref);
          }}
          onEndClassError={(err) => setJoinError(err)}
        />
      </LiveKitRoom>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      <header className="bg-surface border-b border-border-muted px-md sm:px-lg h-16 flex items-center justify-between">
        <Link
          href={backHref}
          className="inline-flex items-center gap-xs font-label text-label-md text-muted-stone hover:text-on-surface"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back</span>
        </Link>
        <span className="font-label text-label-md text-on-surface">
          Live classroom pre-join
        </span>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-md sm:px-lg py-2xl grid grid-cols-1 lg:grid-cols-12 gap-xl items-center">
        {/* Camera Preview (Stitch Screen 18) */}
        <div className="lg:col-span-7 flex flex-col gap-md">
          <div className="aspect-video w-full rounded-lg bg-stage text-on-stage border border-border-muted overflow-hidden relative flex items-center justify-center">
            {camEnabled && !deviceError ? (
              <video
                ref={previewVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-sm">
                <div className="w-16 h-16 rounded-full bg-primary text-on-primary flex items-center justify-center font-headline text-headline-md">
                  {getInitials(user.name)}
                </div>
                <span className="font-body text-body-md text-on-stage-surface">
                  Camera off ({user.name})
                </span>
              </div>
            )}

            <div className="absolute bottom-4 flex items-center gap-sm">
              <button
                type="button"
                onClick={() => setMicEnabled((m) => !m)}
                aria-label={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
                className="w-10 h-10 rounded-full bg-stage-surface text-on-stage hover:bg-primary flex items-center justify-center border border-on-stage/20"
              >
                {micEnabled ? (
                  <Mic className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <MicOff className="w-4 h-4 text-error" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setCamEnabled((c) => !c)}
                aria-label={camEnabled ? 'Turn off camera' : 'Turn on camera'}
                className="w-10 h-10 rounded-full bg-stage-surface text-on-stage hover:bg-primary flex items-center justify-center border border-on-stage/20"
              >
                {camEnabled ? (
                  <Video className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <VideoOff className="w-4 h-4 text-error" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {deviceError ? (
            <div
              role="alert"
              className="rounded border border-warning/30 bg-warning-container text-on-warning-container p-sm flex items-center gap-sm"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-body text-label-sm">{deviceError}</span>
            </div>
          ) : null}
        </div>

        {/* Join Card */}
        <div className="lg:col-span-5 bg-surface rounded-lg border border-border-muted p-lg flex flex-col gap-md">
          <h1 className="font-headline text-headline-md text-on-surface">Ready to join?</h1>
          <p className="font-body text-body-md text-muted-stone">
            Verify your microphone and camera settings before entering the live classroom.
          </p>

          {joinError ? (
            <ErrorBanner error={joinError} title="Unable to join live classroom" />
          ) : null}

          <div className="flex flex-col gap-xs text-body-md text-muted-stone">
            <span>
              Participant: <strong className="text-on-surface">{user.name}</strong>
            </span>
            <span>
              Microphone:{' '}
              <strong className="text-on-surface">{micEnabled ? 'On' : 'Muted'}</strong>
            </span>
            <span>
              Camera: <strong className="text-on-surface">{camEnabled ? 'On' : 'Off'}</strong>
            </span>
          </div>

          <Button disabled={joining} onClick={() => void handleJoin()} className="w-full mt-xs">
            {joining ? 'Requesting room access...' : 'Join classroom'}
          </Button>

          <p className="font-body text-label-sm text-muted-stone">
            Access is granted during the scheduled join window for enrolled students and the course
            instructor.
          </p>
        </div>
      </main>
    </div>
  );
}
