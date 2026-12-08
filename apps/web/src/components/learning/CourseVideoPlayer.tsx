import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Captions,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  VideoOff,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/Button";

interface CourseVideoPlayerProps {
  title: string;
  mediaUrl: string | null;
  mediaMime: string | null;
  mediaAssetKey?: string | null;
  isLoading: boolean;
  error: string | null;
  captionsVtt?: string | null;
  initialPositionSeconds: number;
  onRetryMedia?: () => void;
  onCheckpoint?: (
    positionSeconds: number,
    watchedDeltaSeconds: number,
    durationSeconds?: number,
  ) => void;
  onEnded?: () => void;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2] as const;

function formatTime(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function CourseVideoPlayer({
  title,
  mediaUrl,
  mediaMime,
  mediaAssetKey,
  isLoading,
  error,
  captionsVtt,
  initialPositionSeconds,
  onRetryMedia,
  onCheckpoint,
  onEnded,
  videoRef: externalVideoRef,
}: CourseVideoPlayerProps) {
  const internalVideoRef = useRef<HTMLVideoElement>(null);
  const videoRef = externalVideoRef ?? internalVideoRef;
  const containerRef = useRef<HTMLDivElement>(null);
  const lastSavedSecRef = useRef<number>(initialPositionSeconds);
  const hasRestoredPositionRef = useRef<boolean>(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [captionsEnabled, setCaptionsEnabled] = useState(Boolean(captionsVtt?.trim()));
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [resumedBannerSec, setResumedBannerSec] = useState<number | null>(null);

  const hasCaptions = Boolean(captionsVtt?.trim());

  const captionsUrl = useMemo(() => {
    if (!captionsVtt?.trim()) return null;
    const raw = captionsVtt.trim().startsWith("WEBVTT")
      ? captionsVtt.trim()
      : `WEBVTT\n\n${captionsVtt.trim()}`;
    return URL.createObjectURL(new Blob([raw], { type: "text/vtt" }));
  }, [captionsVtt]);

  useEffect(() => {
    return () => {
      if (captionsUrl) {
        URL.revokeObjectURL(captionsUrl);
      }
    };
  }, [captionsUrl]);

  useEffect(() => {
    hasRestoredPositionRef.current = false;
    lastSavedSecRef.current = initialPositionSeconds;
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setResumedBannerSec(null);
    setCaptionsEnabled(Boolean(captionsVtt?.trim()));
  }, [mediaUrl, initialPositionSeconds, captionsVtt]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !el.textTracks || el.textTracks.length === 0) return;
    for (let i = 0; i < el.textTracks.length; i++) {
      const track = el.textTracks[i];
      if (track) {
        track.mode = captionsEnabled ? "showing" : "hidden";
      }
    }
  }, [captionsEnabled, captionsUrl, videoRef]);

  const flushCheckpoint = (forcePosition?: number) => {
    if (!onCheckpoint || !videoRef.current) return;
    const sec = Math.round(forcePosition ?? videoRef.current.currentTime ?? 0);
    const total = Number.isFinite(videoRef.current.duration)
      ? Math.round(videoRef.current.duration)
      : 0;
    const delta = Math.max(0, sec - lastSavedSecRef.current);
    if (delta >= 5 || sec !== lastSavedSecRef.current) {
      lastSavedSecRef.current = sec;
      onCheckpoint(sec, delta, total > 0 ? total : undefined);
    }
  };

  if (isLoading) {
    return (
      <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border border-border-subtle bg-slate-900 p-6 text-center text-white">
        <Play className="h-10 w-10 animate-pulse text-brand-accent" aria-hidden="true" />
        <p className="mt-3 text-sm font-semibold">{title}</p>
        <p className="mt-1 text-xs text-slate-300">Loading video stream...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex aspect-video flex-col items-center justify-center gap-3 rounded-2xl border border-red-200 bg-red-50/70 p-6 text-center dark:border-red-900/60 dark:bg-red-950/30"
      >
        <AlertTriangle className="h-9 w-9 text-red-600 dark:text-red-400" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-sm font-bold text-text-main">Video playback unavailable</p>
          <p className="max-w-md text-xs text-text-secondary">{error}</p>
        </div>
        {onRetryMedia ? (
          <Button type="button" variant="outline" size="sm" onClick={onRetryMedia}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry Loading Video
          </Button>
        ) : null}
      </div>
    );
  }

  const isPlayableVideo = Boolean(mediaAssetKey && mediaUrl && mediaMime?.startsWith("video/"));

  if (!isPlayableVideo) {
    return (
      <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-2xl border border-border-subtle bg-slate-900/95 p-6 text-center text-white">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-slate-200">
          <VideoOff className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-bold text-white">Video not available for this lesson</p>
          <p className="max-w-md text-xs leading-relaxed text-slate-300">
            No video file is currently uploaded or streaming provider is unavailable. Study the
            lesson notes and resources below.
          </p>
        </div>
        {initialPositionSeconds > 0 ? (
          <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] text-slate-200">
            Last saved position: {formatTime(initialPositionSeconds)}
          </span>
        ) : null}
      </div>
    );
  }

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const handleToggleFullscreen = () => {
    if (!containerRef.current) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void containerRef.current.requestFullscreen?.().catch(() => {});
    }
  };

  const handleSpeedChange = (nextRate: number) => {
    setPlaybackRate(nextRate);
    if (videoRef.current) {
      videoRef.current.playbackRate = nextRate;
    }
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    setIsMuted(nextVol === 0);
    if (videoRef.current) {
      videoRef.current.volume = nextVol;
      videoRef.current.muted = nextVol === 0;
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      if (!nextMuted && volume === 0) {
        setVolume(0.8);
        videoRef.current.volume = 0.8;
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className="overflow-hidden rounded-2xl border border-slate-800 bg-black shadow-sm"
    >
      <div className="relative aspect-video w-full bg-black">
        <video
          ref={videoRef}
          src={mediaUrl!}
          playsInline
          onClick={togglePlay}
          className="h-full w-full cursor-pointer object-contain"
          onLoadedMetadata={() => {
            const el = videoRef.current;
            if (!el) return;
            const total = Number.isFinite(el.duration) ? el.duration : 0;
            setDuration(total);
            el.playbackRate = playbackRate;
            el.volume = volume;
            el.muted = isMuted;
            if (
              !hasRestoredPositionRef.current &&
              initialPositionSeconds > 0 &&
              (total === 0 || initialPositionSeconds < total - 2)
            ) {
              hasRestoredPositionRef.current = true;
              el.currentTime = initialPositionSeconds;
              setCurrentTime(initialPositionSeconds);
              setResumedBannerSec(initialPositionSeconds);
            }
          }}
          onPlay={() => setIsPlaying(true)}
          onPause={() => {
            setIsPlaying(false);
            flushCheckpoint();
          }}
          onTimeUpdate={() => {
            const el = videoRef.current;
            if (!el) return;
            const sec = el.currentTime || 0;
            setCurrentTime(sec);
            if (Math.abs(sec - lastSavedSecRef.current) >= 15) {
              flushCheckpoint(sec);
            }
          }}
          onEnded={() => {
            setIsPlaying(false);
            onEnded?.();
          }}
        >
          {captionsUrl ? (
            <track
              kind="captions"
              label="English"
              srcLang="en"
              src={captionsUrl}
              default={captionsEnabled}
            />
          ) : null}
        </video>

        {resumedBannerSec !== null ? (
          <div className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/75 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
            Resumed from {formatTime(resumedBannerSec)}
          </div>
        ) : null}
      </div>

      {/* Custom Responsive Controls Bar */}
      <div className="space-y-2 border-t border-slate-800 bg-[#101B36] px-3 py-2.5 text-white">
        <input
          type="range"
          aria-label="Seek video position"
          min={0}
          max={duration > 0 ? Math.floor(duration) : 100}
          value={Math.floor(currentTime)}
          disabled={duration <= 0}
          onChange={(e) => {
            const nextSec = Number(e.target.value);
            setCurrentTime(nextSec);
            if (videoRef.current) {
              videoRef.current.currentTime = nextSec;
            }
          }}
          className="h-1.5 w-full cursor-pointer accent-[#6C63FF]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label={isPlaying ? "Pause video" : "Play video"}
              onClick={togglePlay}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/20"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>

            <span className="font-mono text-[11px] text-slate-200">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>

            <button
              type="button"
              aria-label={isMuted ? "Unmute" : "Mute"}
              onClick={handleToggleMute}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 transition hover:bg-white/10 hover:text-white"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              aria-label="Volume"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              className="hidden h-1 w-16 cursor-pointer accent-[#6C63FF] sm:block"
            />
          </div>

          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="player-speed-select">
              Playback speed
            </label>
            <select
              id="player-speed-select"
              aria-label="Playback speed"
              value={String(playbackRate)}
              onChange={(e) => handleSpeedChange(Number(e.target.value))}
              className="rounded-md border border-white/20 bg-white/10 px-2 py-1 text-[11px] font-semibold text-white outline-none hover:bg-white/15"
            >
              {SPEED_OPTIONS.map((rate) => (
                <option key={rate} value={String(rate)} className="bg-slate-900 text-white">
                  {rate}x
                </option>
              ))}
            </select>

            <button
              type="button"
              aria-label={
                hasCaptions
                  ? captionsEnabled
                    ? "Disable captions"
                    : "Enable captions"
                  : "Captions unavailable"
              }
              disabled={!hasCaptions}
              onClick={() => setCaptionsEnabled((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                !hasCaptions
                  ? "cursor-not-allowed text-slate-500"
                  : captionsEnabled
                    ? "bg-[#6C63FF] text-white"
                    : "bg-white/10 text-slate-200 hover:bg-white/20"
              }`}
            >
              <Captions className="h-3.5 w-3.5" aria-hidden="true" />
              CC
            </button>

            <button
              type="button"
              aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              onClick={handleToggleFullscreen}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 transition hover:bg-white/10 hover:text-white"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
