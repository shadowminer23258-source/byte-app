import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Link2, Square, SwitchCamera, Upload, Video, X } from "lucide-react";
import { cn } from "@/lib/cn";
import {
  BOARDS,
  MAX_RECORD_SECONDS,
  MAX_UPLOAD_BYTES,
  cleanHandle,
  formatSeconds,
  parseVideoLink,
  validHandle,
  youtubePoster,
  type BoardId,
  type Intent,
  type VideoSource,
} from "@/lib/byte/model";
import { useByte } from "@/lib/byte/store";

type Take = { blob: Blob; url: string; mime: string };
type Tab = "record" | "upload" | "link";

export function Composer({ intent }: { intent: Intent }) {
  const { closeComposer, publish, handle, threads } = useByte();
  const navigate = useNavigate();
  const titleId = useId();
  const replyThread = intent.mode === "reply" ? threads.find((thread) => thread.id === intent.threadId) : undefined;

  const [tab, setTab] = useState<Tab>("record");
  const [boardId, setBoardId] = useState<BoardId>(
    intent.mode === "thread" ? (intent.boardId ?? "cuts") : (replyThread?.boardId ?? "cuts"),
  );
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [name, setName] = useState(handle);
  const [take, setTake] = useState<Take | null>(null);
  const [link, setLink] = useState("");
  const [linked, setLinked] = useState<VideoSource | null>(null);
  const [linkError, setLinkError] = useState("");
  const [phase, setPhase] = useState<"idle" | "live" | "recording" | "review">("idle");
  const [facing, setFacing] = useState<"user" | "environment">("environment");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const liveRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawRef = useRef<number | null>(null);
  const facingRef = useRef(facing);
  facingRef.current = facing;

  const closeRef = useRef(closeComposer);
  closeRef.current = closeComposer;
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      alive.current = false;
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      stopRecorder();
      stopDraw();
      stopStream();
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
    // Mount/unmount only — camera teardown must not rerun when the forum re-renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (take) URL.revokeObjectURL(take.url);
    };
  }, [take]);

  function stopStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (liveRef.current) liveRef.current.srcObject = null;
  }

  function stopRecorder() {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    recorderRef.current = null;
  }

  function stopDraw() {
    if (drawRef.current) cancelAnimationFrame(drawRef.current);
    drawRef.current = null;
  }

  function paintFrame() {
    const video = liveRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) return;
    const target = 9 / 16;
    let sx = 0;
    let sy = 0;
    let sw = width;
    let sh = height;
    if (width / height > target) {
      sw = height * target;
      sx = (width - sw) / 2;
    } else {
      sh = width / target;
      sy = (height - sh) / 2;
    }
    context.save();
    if (facingRef.current === "user") {
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(video, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    context.restore();
  }

  function loopPaint() {
    paintFrame();
    drawRef.current = requestAnimationFrame(loopPaint);
  }

  function clearTimer() {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
  }

  function replaceTake(next: Take | null) {
    setTake((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return next;
    });
  }

  async function openCamera(nextFacing = facing) {
    setError("");
    stopStream();
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser can't open the camera. Upload a clip instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: nextFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: true,
      });
      streamRef.current = stream;
      if (liveRef.current) {
        liveRef.current.srcObject = stream;
        await liveRef.current.play();
      }
      setPhase("live");
    } catch {
      setError("Camera permission was blocked. You can still upload a video or paste a link.");
      setPhase("idle");
    }
  }

  function pickMime() {
    if (typeof MediaRecorder === "undefined") return "";
    const types = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
    return types.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
  }

  function beginRecording() {
    const stream = streamRef.current;
    if (!stream) return;
    if (typeof MediaRecorder === "undefined") {
      setError("Recording isn't supported here. Upload a clip instead.");
      return;
    }
    const mime = pickMime();
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = 1280;
    canvasRef.current = canvas;
    let recorded = stream;
    if (typeof canvas.captureStream === "function") {
      const painted = canvas.captureStream(30);
      const audio = stream.getAudioTracks()[0];
      if (audio) painted.addTrack(audio);
      recorded = painted;
      loopPaint();
    }
    let recorder: MediaRecorder;
    try {
      recorder = mime ? new MediaRecorder(recorded, { mimeType: mime }) : new MediaRecorder(recorded);
    } catch {
      stopDraw();
      setError("Recording isn't supported here. Upload a clip instead.");
      return;
    }
    chunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      clearTimer();
      stopDraw();
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mime || "video/webm" });
      stopStream();
      if (!alive.current) return;
      if (blob.size === 0) {
        setError("That take came out empty. Try again.");
        setPhase("idle");
        return;
      }
      replaceTake({ blob, url: URL.createObjectURL(blob), mime: blob.type });
      setPhase("review");
    };
    recorderRef.current = recorder;
    recorder.start();
    setElapsed(0);
    setPhase("recording");
    const started = Date.now();
    timerRef.current = window.setInterval(() => {
      const next = Math.min(MAX_RECORD_SECONDS, Math.floor((Date.now() - started) / 1000));
      setElapsed(next);
      if (next >= MAX_RECORD_SECONDS) {
        stopRecorder();
      }
    }, 200);
  }

  function finishRecording() {
    stopRecorder();
  }

  function onFile(file: File | undefined) {
    setError("");
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      setError("That file isn't a video.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("Keep uploads under 40 MB.");
      return;
    }
    replaceTake({ blob: file, url: URL.createObjectURL(file), mime: file.type });
    setPhase("review");
    setTab("upload");
  }

  function applyLink() {
    const parsed = parseVideoLink(link);
    if (!parsed) {
      setLinked(null);
      setLinkError("Paste a full link — YouTube, Vimeo, or a video file.");
      return;
    }
    setLinkError("");
    setLinked(parsed);
  }

  function switchTab(next: Tab) {
    if (next !== "record") {
      stopRecorder();
      clearTimer();
      stopStream();
      if (phase === "recording" || phase === "live") setPhase(take ? "review" : "idle");
    }
    setTab(next);
    setError("");
  }

  const handleOk = validHandle(name);
  const hasMedia = tab === "link" ? Boolean(linked) : Boolean(take);
  const titleOk = intent.mode === "reply" || title.trim().length >= 3;
  const problem = !handleOk
    ? "Add a handle — 2 to 18 letters, numbers, or dots."
    : !titleOk
      ? "Give the byte a title."
      : !hasMedia
        ? "Record, upload, or paste a clip."
        : "";

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (problem || busy) return;
    setBusy(true);
    setError("");
    try {
      const threadId = await publish({
        mode: intent.mode === "reply" ? "reply" : "thread",
        threadId: intent.mode === "reply" ? intent.threadId : undefined,
        boardId: intent.mode === "substrand" ? intent.boardId : boardId,
        title,
        caption,
        handle: cleanHandle(name),
        source: tab === "link" && linked ? linked : undefined,
        blob: tab !== "link" ? take?.blob : undefined,
        parentId: intent.mode === "substrand" ? intent.threadId : undefined,
        fromPostId: intent.mode === "substrand" ? intent.postId : undefined,
      });
      closeComposer();
      if (intent.mode === "thread") {
        void navigate({ to: "/thread/$threadId", params: { threadId } });
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Couldn't post that byte.");
      setBusy(false);
    }
  }

  const previewUrl =
    tab === "link" && linked
      ? linked.kind === "embed" && linked.provider === "youtube"
        ? youtubePoster(linked.id)
        : null
      : null;

  return (
    <div className="byte-sheet fixed inset-0 z-50 flex flex-col items-center bg-bg" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <form onSubmit={onSubmit} className="mx-auto flex h-full w-full max-w-lg flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <h2 id={titleId} className="text-3xl leading-none font-extrabold tracking-tight text-fg">
              {intent.mode === "reply" ? "Reply" : "New byte"}
            </h2>
            {replyThread && <p className="mt-1 text-sm text-muted">{replyThread.title}</p>}
          </div>
          <button
            type="button"
            onClick={closeComposer}
            className="tap flex size-11 items-center justify-center rounded-full border border-line text-fg"
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
          {intent.mode === "thread" && (
            <div className="space-y-2">
              <p className="text-sm text-muted">
                Board
                <span className="text-faint"> · {BOARDS.find((board) => board.id === boardId)?.line}</span>
              </p>
              <div className="scroll-row flex gap-2 overflow-x-auto">
                {BOARDS.map((board) => (
                  <button
                    key={board.id}
                    type="button"
                    onClick={() => setBoardId(board.id)}
                    className={cn(
                      "tap h-11 shrink-0 rounded-full border px-4 text-sm",
                      boardId === board.id
                        ? "border-violet bg-violet text-white"
                        : "border-line bg-surface text-faint hover:border-violet hover:bg-violet hover:text-white",
                    )}
                  >
                    {board.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {intent.mode === "thread" && (
            <label className="block space-y-2">
              <span className="text-sm text-muted">Title</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value.slice(0, 80))}
                placeholder="the lights are on"
                className="h-11 w-full rounded-full border border-line bg-surface px-4 text-base text-fg outline-none placeholder:text-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet"
              />
            </label>
          )}

          <label className="block space-y-2">
            <span className="flex items-center justify-between text-sm text-muted">
              Caption
              <span className="tabular-nums">{caption.length}/280</span>
            </span>
            <textarea
              value={caption}
              onChange={(event) => setCaption(event.target.value.slice(0, 280))}
              rows={3}
              placeholder="Optional. What should people notice?"
              className="w-full resize-none rounded-2xl border border-line bg-surface px-4 py-3 text-base text-fg outline-none placeholder:text-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet"
            />
          </label>

          <label className="block space-y-2">
            <span className="text-sm text-muted">Handle</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value.slice(0, 18))}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="your.handle"
              className="h-11 w-full rounded-full border border-line bg-surface px-4 text-base text-fg outline-none placeholder:text-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet"
            />
          </label>

          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Clip source">
              <TabButton current={tab} id="record" icon={<Video className="size-4" />} onSelect={switchTab}>
                Record
              </TabButton>
              <TabButton current={tab} id="upload" icon={<Upload className="size-4" />} onSelect={switchTab}>
                Upload
              </TabButton>
              <TabButton current={tab} id="link" icon={<Link2 className="size-4" />} onSelect={switchTab}>
                Link
              </TabButton>
            </div>

            {tab === "record" && (
              <div className="space-y-3">
                <div className="relative mx-auto aspect-[9/16] h-[62dvh] max-w-full overflow-hidden rounded-3xl border border-line bg-surface">
                  <video
                    ref={liveRef}
                    muted
                    playsInline
                    className={cn(
                      "absolute inset-0 h-full w-full object-cover",
                      facing === "user" && "byte-mirror",
                      phase === "live" || phase === "recording" ? "block" : "hidden",
                    )}
                  />
                  {phase === "review" && take && (
                    <video src={take.url} controls playsInline className="absolute inset-0 h-full w-full object-cover" />
                  )}
                  {phase === "idle" && (
                    <div className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-muted">
                      Vertical, up to {MAX_RECORD_SECONDS} seconds. The camera stays off until you open it.
                    </div>
                  )}
                  {phase === "recording" && (
                    <span className="absolute top-3 left-3 rounded-full bg-bg/80 px-2 py-1 text-xs text-fg tabular-nums">
                      REC {formatSeconds(elapsed)} / {formatSeconds(MAX_RECORD_SECONDS)}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {phase === "idle" && (
                    <button
                      type="button"
                      onClick={() => void openCamera()}
                      className="tap h-11 rounded-full bg-violet px-4 text-sm font-medium text-white"
                    >
                      Open camera
                    </button>
                  )}
                  {phase === "live" && (
                    <>
                      <button
                        type="button"
                        onClick={beginRecording}
                        className="tap h-11 rounded-full bg-violet px-4 text-sm font-medium text-white"
                      >
                        Start recording
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = facing === "user" ? "environment" : "user";
                          setFacing(next);
                          void openCamera(next);
                        }}
                        className="tap inline-flex h-11 items-center gap-2 rounded-full border border-line px-4 text-sm text-fg"
                      >
                        <SwitchCamera className="size-4" />
                        Flip
                      </button>
                    </>
                  )}
                  {phase === "recording" && (
                    <button
                      type="button"
                      onClick={finishRecording}
                      className="tap inline-flex h-11 items-center gap-2 rounded-full bg-violet px-4 text-sm font-medium text-white"
                    >
                      <Square className="size-4 fill-current" />
                      Stop
                    </button>
                  )}
                  {phase === "review" && (
                    <button
                      type="button"
                      onClick={() => {
                        replaceTake(null);
                        setPhase("idle");
                      }}
                      className="tap h-11 rounded-full border border-line px-4 text-sm text-fg"
                    >
                      Retake
                    </button>
                  )}
                </div>
              </div>
            )}

            {tab === "upload" && (
              <div className="space-y-3">
                {take && phase === "review" ? (
                  <video
                    src={take.url}
                    controls
                    playsInline
                    className="aspect-video w-full rounded-2xl border border-line bg-surface object-contain"
                  />
                ) : (
                  <div className="flex aspect-video items-center justify-center rounded-2xl border border-dashed border-line bg-surface px-6 text-center text-sm text-muted">
                    A video from your camera roll, up to 40 MB.
                  </div>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept="video/*"
                  className="sr-only"
                  onChange={(event) => {
                    onFile(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="tap h-11 rounded-full border border-line px-4 text-sm text-fg"
                >
                  {take ? "Choose a different video" : "Choose a video"}
                </button>
              </div>
            )}

            {tab === "link" && (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <input
                    value={link}
                    onChange={(event) => {
                      setLink(event.target.value);
                      setLinked(null);
                      setLinkError("");
                    }}
                    placeholder="https://"
                    inputMode="url"
                    className="h-11 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-base text-fg outline-none placeholder:text-faint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet"
                  />
                  <button
                    type="button"
                    onClick={applyLink}
                    className="tap h-11 shrink-0 rounded-full bg-violet px-4 text-sm font-medium text-white"
                  >
                    Use
                  </button>
                </div>
                {linkError && <p className="text-sm text-fg">{linkError}</p>}
                {linked?.kind === "remote" && (
                  <video
                    src={linked.src}
                    controls
                    playsInline
                    className="aspect-video w-full rounded-2xl border border-line bg-surface object-contain"
                  />
                )}
                {linked?.kind === "embed" && previewUrl && (
                  <img src={previewUrl} alt="" className="aspect-video w-full rounded-2xl border border-line object-cover" />
                )}
                {linked?.kind === "embed" && !previewUrl && (
                  <p className="text-sm text-muted">Vimeo is ready. It plays on the byte.</p>
                )}
              </div>
            )}
          </div>

          {(error || problem) && <p className="text-sm text-fg">{error || problem}</p>}
        </div>

        <footer className="dock border-t border-line px-4 pt-3">
          <button
            type="submit"
            disabled={Boolean(problem) || busy}
            className="tap h-12 w-full rounded-full bg-violet text-base font-medium text-white disabled:opacity-40"
          >
            {busy ? "Posting" : intent.mode === "reply" ? "Reply" : "Post byte"}
          </button>
        </footer>
      </form>
    </div>
  );
}

function TabButton({
  current,
  id,
  icon,
  onSelect,
  children,
}: {
  current: Tab;
  id: Tab;
  icon: ReactNode;
  onSelect: (tab: Tab) => void;
  children: string;
}) {
  const on = current === id;
  return (
    <button
      type="button"
      role="tab"
      aria-selected={on}
      onClick={() => onSelect(id)}
      className={cn(
        "tap inline-flex h-11 items-center justify-center gap-2 rounded-full border text-sm",
        on ? "border-violet bg-violet text-white" : "border-line bg-surface text-faint hover:border-violet hover:bg-violet hover:text-white",
      )}
    >
      {icon}
      {children}
    </button>
  );
}
