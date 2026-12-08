import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Flashlight, Grid3x3, Layers, SwitchCamera, Undo2, Upload, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { saveClip } from "@/lib/byte/clips";
import {
  BOARD_PICKS,
  LOOP_LIMIT_SECONDS,
  boardById,
  cleanHandle,
  validHandle,
  type BoardId,
  type Intent,
} from "@/lib/byte/model";
import { useByte } from "@/lib/byte/store";

type Segment = { blob: Blob; url: string; seconds: number };

export function Studio({ intent }: { intent: Intent }) {
  const { closeComposer, publish, handle, threads, saveDraft } = useByte();
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawRef = useRef<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const holdStart = useRef(0);
  const facingRef = useRef<"user" | "environment">("environment");
  const alive = useRef(true);

  const [facing, setFacing] = useState<"user" | "environment">("environment");
  const [segments, setSegments] = useState<Segment[]>([]);
  const [holding, setHolding] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [ghost, setGhost] = useState(false);
  const [ghostUrl, setGhostUrl] = useState("");
  const [grid, setGrid] = useState(false);
  const [torch, setTorch] = useState(false);
  const [locked, setLocked] = useState<{ x: number; y: number } | null>(null);
  const [error, setError] = useState("");
  const [posting, setPosting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [caption, setCaption] = useState("");
  const [title, setTitle] = useState("");
  const sub = intent.mode === "substrand";
  const [boardId, setBoardId] = useState<BoardId>(
    intent.mode === "thread" ? (intent.boardId ?? "cuts") : sub ? intent.boardId : "cuts",
  );
  const chain = intent.mode === "reply";
  const [threadId, setThreadId] = useState(intent.mode === "reply" || sub ? intent.threadId : threads[0]?.id ?? "");
  const [name, setName] = useState(handle);
  const fileRef = useRef<HTMLInputElement>(null);
  const [trimUrl, setTrimUrl] = useState("");
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(LOOP_LIMIT_SECONDS);

  const total = segments.reduce((sum, segment) => sum + segment.seconds, 0);
  const shown = Math.min(LOOP_LIMIT_SECONDS, total + (holding ? elapsed : 0));

  const segmentsRef = useRef<Segment[]>([]);
  segmentsRef.current = segments;

  useEffect(() => {
    alive.current = true;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    void openCamera("environment");
    return () => {
      alive.current = false;
      document.body.style.overflow = previous;
      stopDraw();
      stopRecorder();
      stopStream();
      for (const segment of segmentsRef.current) URL.revokeObjectURL(segment.url);
    };
    // Camera opens once per studio session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }

  function stopDraw() {
    if (drawRef.current) cancelAnimationFrame(drawRef.current);
    drawRef.current = null;
  }

  function stopRecorder() {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    recorderRef.current = null;
  }

  function paint() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;
    const ctx = canvas.getContext("2d");
    if (!ctx || !video.videoWidth) return;
    const target = 9 / 16;
    let sx = 0;
    let sy = 0;
    let sw = video.videoWidth;
    let sh = video.videoHeight;
    if (sw / sh > target) {
      sw = sh * target;
      sx = (video.videoWidth - sw) / 2;
    } else {
      sh = sw / target;
      sy = (video.videoHeight - sh) / 2;
    }
    ctx.save();
    if (facingRef.current === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  function loopPaint() {
    paint();
    drawRef.current = requestAnimationFrame(loopPaint);
  }

  async function openCamera(next: "user" | "environment") {
    setError("");
    stopStream();
    facingRef.current = next;
    setFacing(next);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser can't open the camera. Import a clip instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: next }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      setError("Camera permission was blocked. You can still import a clip.");
    }
  }

  function rememberGhost() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const snap = document.createElement("canvas");
    snap.width = 180;
    snap.height = 320;
    const ctx = snap.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, snap.width, snap.height);
    snap.toBlob((blob) => {
      if (!blob || !alive.current) return;
      setGhostUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return URL.createObjectURL(blob);
      });
    }, "image/jpeg", 0.7);
  }

  function startHold() {
    if (posting || shown >= LOOP_LIMIT_SECONDS) return;
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === "undefined") {
      setError("Recording isn't available here. Import a clip instead.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = 540;
    canvas.height = 960;
    canvasRef.current = canvas;
    let recorded: MediaStream = stream;
    if (typeof canvas.captureStream === "function") {
      const painted = canvas.captureStream(24);
      const audio = stream.getAudioTracks()[0];
      if (audio) painted.addTrack(audio);
      recorded = painted;
      loopPaint();
    }
    const mime = ["video/mp4", "video/webm;codecs=vp8,opus", "video/webm"].find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
    let recorder: MediaRecorder;
    try {
      recorder = mime ? new MediaRecorder(recorded, { mimeType: mime }) : new MediaRecorder(recorded);
    } catch {
      stopDraw();
      setError("Recording isn't supported here.");
      return;
    }
    chunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      stopDraw();
      const seconds = Math.max(0.2, (Date.now() - holdStart.current) / 1000);
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "video/webm" });
      setHolding(false);
      setElapsed(0);
      if (!alive.current || blob.size === 0) return;
      rememberGhost();
      setSegments((current) => [...current, { blob, url: URL.createObjectURL(blob), seconds }]);
    };
    recorderRef.current = recorder;
    holdStart.current = Date.now();
    recorder.start();
    setHolding(true);
    const tick = window.setInterval(() => {
      const next = (Date.now() - holdStart.current) / 1000;
      setElapsed(next);
      if (total + next >= LOOP_LIMIT_SECONDS) {
        window.clearInterval(tick);
        stopRecorder();
      }
    }, 80);
    const stopTick = () => window.clearInterval(tick);
    recorder.addEventListener("stop", stopTick, { once: true });
  }

  function endHold() {
    if (recorderRef.current && recorderRef.current.state === "recording") stopRecorder();
  }

  async function toggleTorch() {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torch;
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] } as unknown as MediaTrackConstraints);
      setTorch(next);
    } catch {
      setError("Torch isn't available on this camera.");
    }
  }

  function onStagePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (posting || trimUrl) return;
    if ((event.target as HTMLElement).closest("[data-tool]")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    if (event.detail === 1) {
      const rect = event.currentTarget.getBoundingClientRect();
      setLocked({ x: event.clientX - rect.left, y: event.clientY - rect.top });
    }
    startHold();
  }

  async function addTrimmed() {
    const video = document.createElement("video");
    video.src = trimUrl;
    video.muted = true;
    video.playsInline = true;
    await video.play().catch(() => undefined);
    video.pause();
    video.currentTime = trimStart;
    await new Promise((resolve) => {
      video.onseeked = resolve;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 540;
    canvas.height = 960;
    const ctx = canvas.getContext("2d");
    if (!ctx || typeof canvas.captureStream !== "function") return;
    const stream = canvas.captureStream(24);
    const mime = MediaRecorder.isTypeSupported("video/webm") ? "video/webm" : "";
    const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    const done = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || "video/webm" }));
    });
    recorder.start();
    await video.play();
    await new Promise<void>((resolve) => {
      const draw = () => {
        if (video.currentTime >= trimEnd || video.ended) {
          resolve();
          return;
        }
        coverDraw(ctx, video, canvas.width, canvas.height);
        requestAnimationFrame(draw);
      };
      draw();
    });
    video.pause();
    recorder.stop();
    const blob = await done;
    const seconds = Math.max(0.2, Math.min(LOOP_LIMIT_SECONDS - total, trimEnd - trimStart));
    setSegments((current) => [...current, { blob, url: URL.createObjectURL(blob), seconds }]);
    URL.revokeObjectURL(trimUrl);
    setTrimUrl("");
  }

  async function onPost() {
    if (!segments.length || busy) return;
    const author = cleanHandle(name);
    if (!validHandle(author)) {
      setError("Add a handle before posting.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const blob = await stitch(segments.map((segment) => segment.blob));
      const id = await publish({
        mode: sub || intent.mode !== "reply" ? "thread" : "reply",
        threadId: intent.mode === "reply" ? threadId : undefined,
        boardId: sub ? intent.boardId : boardId,
        title: title || caption.slice(0, 80),
        caption,
        handle: author,
        blob,
        parentId: sub ? intent.threadId : undefined,
        fromPostId: sub ? intent.postId : undefined,
      });
      closeComposer();
      void navigate({ to: "/thread/$threadId", params: { threadId: id } });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Couldn't post that byte.");
      setBusy(false);
    }
  }

  async function onDraft() {
    if (!segments.length) return;
    const clipIds: string[] = [];
    for (const segment of segments) {
      const id = crypto.randomUUID();
      await saveClip(id, segment.blob);
      clipIds.push(id);
    }
    saveDraft({
      id: crypto.randomUUID(),
      clipIds,
      caption,
      boardId,
      threadId: chain ? threadId : undefined,
      createdAt: new Date().toISOString(),
    });
    closeComposer();
  }

  const ticks = segments.reduce<number[]>((marks, segment) => {
    const last = marks.at(-1) ?? 0;
    marks.push(last + segment.seconds);
    return marks;
  }, []);

  return (
    <div className="byte-sheet fixed inset-0 z-50 bg-void text-white" role="dialog" aria-modal="true" aria-label="Record a byte">
      <div className="relative mx-auto h-dvh w-full max-w-md overflow-hidden">
        <video
          ref={videoRef}
          muted
          playsInline
          className={cn("absolute inset-0 h-full w-full object-cover", facing === "user" && "byte-mirror")}
        />
        {ghost && ghostUrl && <img src={ghostUrl} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40" />}
        {grid && (
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="absolute inset-x-0 top-1/3 h-px bg-white/40" />
            <div className="absolute inset-x-0 top-2/3 h-px bg-white/40" />
            <div className="absolute inset-y-0 left-1/3 w-px bg-white/40" />
            <div className="absolute inset-y-0 left-2/3 w-px bg-white/40" />
            <div className="absolute inset-x-8 top-1/2 h-px bg-mint/80" />
          </div>
        )}
        {locked && (
          <span
            className="pointer-events-none absolute size-14 -translate-x-1/2 -translate-y-1/2 rounded-md border-2 border-violet shadow-[0_0_12px_var(--color-violet)]"
            style={{ left: locked.x, top: locked.y }}
          />
        )}
        <div className="absolute inset-x-0 top-0 z-10 h-1.5 bg-white/20" aria-hidden="true">
          <div className="h-full bg-mint" style={{ width: `${(shown / LOOP_LIMIT_SECONDS) * 100}%` }} />
          {ticks.map((mark) => (
            <span key={mark} className="absolute top-0 h-full w-0.5 bg-void" style={{ left: `${(mark / LOOP_LIMIT_SECONDS) * 100}%` }} />
          ))}
        </div>
        <div
          className="absolute inset-0"
          onPointerDown={onStagePointerDown}
          onPointerUp={endHold}
          onPointerCancel={endHold}
        />
        <div className="absolute top-4 right-3 z-20 flex flex-col gap-2" data-tool="1">
          <Tool label={ghost ? "Ghost on" : "Ghost mode"} onClick={() => setGhost((value) => !value)} on={ghost}>
            <Layers className="size-5" />
          </Tool>
          <Tool label={grid ? "Grid on" : "Grid"} onClick={() => setGrid((value) => !value)} on={grid}>
            <Grid3x3 className="size-5" />
          </Tool>
          <Tool label="Flip camera" onClick={() => void openCamera(facing === "user" ? "environment" : "user")}>
            <SwitchCamera className="size-5" />
          </Tool>
          <Tool label={torch ? "Torch on" : "Torch"} onClick={() => void toggleTorch()} on={torch}>
            <Flashlight className="size-5" />
          </Tool>
          <Tool label="Import" onClick={() => fileRef.current?.click()}>
            <Upload className="size-5" />
          </Tool>
        </div>
        <button type="button" data-tool="1" onClick={closeComposer} aria-label="Close" className="tap absolute top-3 left-3 z-20 grid size-11 place-items-center rounded-full bg-void/70">
          <X className="size-5" />
        </button>
        <p className="absolute top-4 left-16 z-20 text-sm font-semibold text-mint tabular-nums">
          {shown.toFixed(1)} / {LOOP_LIMIT_SECONDS}s
        </p>
        {error && <p className="absolute inset-x-4 top-16 z-20 rounded-2xl bg-void/80 px-3 py-2 text-sm">{error}</p>}
        <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-center gap-6 px-6 pb-8" data-tool="1">
          <button
            type="button"
            aria-label="Undo last cut"
            disabled={!segments.length || holding}
            onClick={() =>
              setSegments((current) => {
                const last = current.at(-1);
                if (last) URL.revokeObjectURL(last.url);
                return current.slice(0, -1);
              })
            }
            className="tap grid size-11 place-items-center rounded-full bg-void/70 disabled:opacity-30"
          >
            <Undo2 className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Hold to record"
            onPointerDown={(event) => {
              event.stopPropagation();
              event.currentTarget.setPointerCapture(event.pointerId);
              startHold();
            }}
            onPointerUp={endHold}
            onPointerCancel={endHold}
            className={cn("grid size-20 place-items-center rounded-full border-4", holding ? "border-mint" : "border-white")}
          >
            <span className={cn("size-14 rounded-full", holding ? "scale-75 bg-mint" : "bg-pink")} />
          </button>
          <button type="button" disabled={!segments.length} onClick={() => setPosting(true)} className="tap h-11 rounded-full bg-violet px-4 text-sm font-bold text-white disabled:opacity-30">
            Next
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="video/*"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            if (trimUrl) URL.revokeObjectURL(trimUrl);
            const url = URL.createObjectURL(file);
            setTrimUrl(url);
            setTrimStart(0);
            setTrimEnd(Math.min(LOOP_LIMIT_SECONDS, LOOP_LIMIT_SECONDS - total));
          }}
        />
        {trimUrl && (
          <div className="absolute inset-x-0 bottom-0 z-30 rounded-t-3xl bg-bg p-4" data-tool="1">
            <p className="text-sm font-semibold">Trim into the loop</p>
            <video src={trimUrl} className="mt-3 aspect-[9/16] max-h-48 w-full rounded-2xl object-cover" muted playsInline controls />
            <label className="mt-3 block text-xs text-muted">
              Start {trimStart.toFixed(1)}s
              <input type="range" min={0} max={LOOP_LIMIT_SECONDS} step={0.1} value={trimStart} onChange={(event) => setTrimStart(Number(event.target.value))} className="byte-range" />
            </label>
            <label className="block text-xs text-muted">
              End {trimEnd.toFixed(1)}s
              <input type="range" min={0} max={LOOP_LIMIT_SECONDS} step={0.1} value={trimEnd} onChange={(event) => setTrimEnd(Number(event.target.value))} className="byte-range" />
            </label>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => void addTrimmed()} className="tap h-11 flex-1 rounded-full bg-violet text-sm font-bold text-white">
                Add cut
              </button>
              <button type="button" onClick={() => { URL.revokeObjectURL(trimUrl); setTrimUrl(""); }} className="tap h-11 rounded-full border border-line px-4 text-sm">
                Cancel
              </button>
            </div>
          </div>
        )}
        {posting && (
          <form
            className="absolute inset-0 z-30 flex flex-col bg-bg"
            onSubmit={(event) => {
              event.preventDefault();
              void onPost();
            }}
          >
            <div className="flex items-center justify-between px-4 py-3">
              <h2 className="text-2xl font-extrabold">Post byte</h2>
              <button type="button" onClick={() => setPosting(false)} className="tap grid size-11 place-items-center rounded-full border border-line" aria-label="Back">
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto px-4 pb-6">
              <video src={segments[0]?.url} className="mx-auto aspect-[9/16] max-h-64 rounded-2xl object-cover" muted playsInline autoPlay loop />
              {sub || intent.mode === "reply" ? (
                <p className="rounded-2xl bg-violet px-4 py-3 text-sm font-semibold text-white">
                  Reply in {boardById(sub ? intent.boardId : (threads.find((item) => item.id === threadId)?.boardId ?? boardId))?.name}
                </p>
              ) : (
                <div>
                  <p className="mb-2 text-sm font-semibold">Board</p>
                  <div className="flex max-h-36 flex-wrap gap-2 overflow-y-auto">
                    {BOARD_PICKS.map((id) => (
                      <button key={id} type="button" onClick={() => setBoardId(id)} className={cn("tap h-10 rounded-full border px-3 text-sm font-semibold", boardId === id ? "border-violet bg-violet text-white" : "border-line bg-surface text-faint")}>
                        {boardById(id)?.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {intent.mode !== "reply" && (
                <input value={title} onChange={(event) => setTitle(event.target.value.slice(0, 80))} placeholder="Title" aria-label="Title" className="h-11 w-full rounded-full border border-line bg-surface px-4" />
              )}
              <textarea value={caption} onChange={(event) => setCaption(event.target.value.slice(0, 280))} rows={3} placeholder="Caption" aria-label="Caption" className="w-full resize-none rounded-2xl border border-line bg-surface px-4 py-3" />
              {!validHandle(handle) && (
                <input value={name} onChange={(event) => setName(event.target.value.slice(0, 18))} placeholder="@handle" aria-label="Handle" className="h-11 w-full rounded-full border border-line bg-surface px-4" />
              )}
              {error && <p className="text-sm text-muted">{error}</p>}
            </div>
            <div className="flex gap-2 px-4 pb-6">
              <button type="button" onClick={() => void onDraft()} className="tap h-12 flex-1 rounded-full border border-line text-sm font-semibold">
                Save draft
              </button>
              <button type="submit" disabled={busy} className="tap h-12 flex-1 rounded-full bg-violet text-base font-bold text-white disabled:opacity-40">
                {busy ? "Posting" : "Post"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function Tool({
  children,
  label,
  onClick,
  on = false,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
  on?: boolean;
}) {
  return (
    <button type="button" aria-label={label} aria-pressed={on} onClick={onClick} className={cn("tap grid size-11 place-items-center rounded-full", on ? "bg-violet text-white" : "bg-void/70 text-white")}>
      {children}
    </button>
  );
}

function coverDraw(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, width: number, height: number) {
  if (!video.videoWidth) return;
  const target = width / height;
  let sx = 0;
  let sy = 0;
  let sw = video.videoWidth;
  let sh = video.videoHeight;
  if (sw / sh > target) {
    sw = sh * target;
    sx = (video.videoWidth - sw) / 2;
  } else {
    sh = sw / target;
    sy = (video.videoHeight - sh) / 2;
  }
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
}

async function stitch(blobs: Blob[]) {
  if (blobs.length === 1) return blobs[0] ?? new Blob();
  const canvas = document.createElement("canvas");
  canvas.width = 540;
  canvas.height = 960;
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof canvas.captureStream !== "function") return blobs[0] ?? new Blob();
  const stream = canvas.captureStream(24);
  const mime = MediaRecorder.isTypeSupported("video/webm") ? "video/webm" : "";
  const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size) chunks.push(event.data);
  };
  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || "video/webm" }));
  });
  recorder.start();
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  for (const blob of blobs) {
    const url = URL.createObjectURL(blob);
    video.src = url;
    await video.play();
    await new Promise<void>((resolve) => {
      const draw = () => {
        if (video.ended || video.paused) {
          resolve();
          return;
        }
        coverDraw(ctx, video, canvas.width, canvas.height);
        requestAnimationFrame(draw);
      };
      video.onended = () => resolve();
      draw();
    });
    URL.revokeObjectURL(url);
  }
  recorder.stop();
  return done;
}
