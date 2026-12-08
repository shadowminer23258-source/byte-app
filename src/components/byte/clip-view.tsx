import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { loadClip } from "@/lib/byte/clips";
import { formatSeconds, youtubePoster, type VideoSource } from "@/lib/byte/model";

type ClipViewProps = {
  source: VideoSource;
  label: string;
  playing?: boolean;
  controls?: boolean;
  seconds?: number;
  fill?: boolean;
  tall?: boolean;
  muted?: boolean;
  onLoop?: () => void;
};

export function ClipView({
  source,
  label,
  playing = false,
  controls = false,
  seconds,
  fill = false,
  tall = false,
  muted = true,
  onLoop,
}: ClipViewProps) {
  const resolved = useResolvedSource(source);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [progress, setProgress] = useState(0);
  const showVideo = Boolean(resolved.src) && (controls || playing);
  const poster = resolved.poster;
  const length = seconds ?? (source.kind === "file" ? source.seconds : undefined);
  const hlsSource = Boolean(resolved.src && isHls(resolved.src));

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !resolved.src || !hlsSource || !showVideo) return;
    if (Hls.isSupported()) {
      // The transmux worker is a blob: URL — the CSP allows it via worker-src.
      const player = new Hls({ enableWorker: true });
      let networkRetries = 0;
      let mediaRetries = 0;
      player.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRetries < 1) {
          networkRetries += 1;
          player.startLoad();
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR && mediaRetries < 2) {
          mediaRetries += 1;
          player.recoverMediaError();
        } else {
          console.warn("[byte] HLS playback failed:", data.details);
          player.destroy();
        }
      });
      player.loadSource(resolved.src);
      player.attachMedia(video);
      return () => player.destroy();
    }
    // Safari / iOS play HLS natively.
    video.src = resolved.src;
  }, [hlsSource, resolved.src, showVideo]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || controls) return;
    video.muted = muted;
    if (playing) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, [playing, controls, resolved.src, muted]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || controls) return;
    const last = { time: 0 };
    const onTime = () => {
      if (!video.duration) return;
      if (last.time > 0.4 && video.currentTime + 0.35 < last.time) onLoop?.();
      last.time = video.currentTime;
      setProgress(video.currentTime / video.duration);
    };
    video.addEventListener("timeupdate", onTime);
    return () => video.removeEventListener("timeupdate", onTime);
  }, [playing, controls, resolved.src, onLoop]);

  const bar = !controls && (
    <span
      className={cn(
        "pointer-events-none absolute inset-x-0 z-30 h-0.5 bg-white/20",
        fill ? "byte-progress" : "bottom-0",
      )}
    >
      <span className="block h-full bg-mint" style={{ width: `${Math.min(100, progress * 100)}%` }} />
    </span>
  );

  return (
    <>
    <div
      className={cn(
        "overflow-hidden bg-surface",
        fill ? "absolute inset-0" : tall ? "relative aspect-[9/16] rounded-3xl" : "relative aspect-video rounded-3xl border border-line",
      )}
    >
      {resolved.embed ? (
        controls ? (
          <iframe
            title={label}
            src={resolved.embed}
            className="absolute inset-0 h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : poster ? (
          <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-surface-2" />
        )
      ) : showVideo && resolved.src ? (
        <video
          ref={videoRef}
          src={hlsSource ? undefined : resolved.src}
          poster={poster}
          controls={controls}
          playsInline
          muted={controls ? false : muted}
          loop={!controls}
          preload="metadata"
          aria-label={label}
          className={cn(
            "absolute inset-0 h-full w-full bg-bg",
            controls && !tall ? "object-contain" : "object-cover",
          )}
        />
      ) : poster ? (
        <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-surface-2 px-6 text-center text-sm text-muted">
          {resolved.missing ? "This clip isn't on this device anymore." : "Loading clip"}
        </div>
      )}

      {!controls && !resolved.embed && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span
            className={
            playing
              ? "sr-only"
              : "flex size-14 items-center justify-center rounded-full bg-bg/70 text-fg"
            }
          >
            <Play className="size-5 translate-x-px" aria-hidden="true" />
            <span className="sr-only">Play preview</span>
          </span>
        </span>
      )}

      {length != null && !controls && !fill && (
        <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-bg/80 px-2 py-1 text-xs font-semibold text-mint tabular-nums">
          {formatSeconds(length)}
        </span>
      )}
      {!fill && bar}
    </div>
    {fill && bar}
    </>
  );
}

function isHls(src: string) {
  return src.includes(".m3u8") || src.includes("video.bsky.app");
}

function useResolvedSource(source: VideoSource) {
  const [clipUrl, setClipUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (source.kind !== "clip") return;
    let url: string | null = null;
    let dead = false;
    setMissing(false);
    loadClip(source.clipId)
      .then((blob) => {
        if (dead) return;
        if (!blob) {
          setMissing(true);
          return;
        }
        url = URL.createObjectURL(blob);
        setClipUrl(url);
      })
      .catch(() => {
        if (!dead) setMissing(true);
      });
    return () => {
      dead = true;
      if (url) URL.revokeObjectURL(url);
      setClipUrl(null);
    };
  }, [source]);

  if (source.kind === "file") {
    return { src: source.src, poster: source.poster, embed: null, missing: false };
  }
  if (source.kind === "remote") {
    return { src: source.src, poster: undefined, embed: null, missing: false };
  }
  if (source.kind === "embed") {
    if (source.provider === "youtube") {
      return {
        src: undefined,
        poster: youtubePoster(source.id),
        embed: `https://www.youtube-nocookie.com/embed/${source.id}?rel=0`,
        missing: false,
      };
    }
    return {
      src: undefined,
      poster: undefined,
      embed: `https://player.vimeo.com/video/${source.id}`,
      missing: false,
    };
  }
  return { src: clipUrl ?? undefined, poster: undefined, embed: null, missing };
}
