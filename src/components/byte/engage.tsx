import { Heart, Repeat2 } from "lucide-react";
import { LoopIcon } from "@/components/byte/loop-icon";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { likeCount, rebyteCount, type Post } from "@/lib/byte/model";
import { useByte } from "@/lib/byte/store";

const actionClass =
  "tap inline-flex h-11 items-center justify-center gap-1.5 px-1 text-sm font-semibold whitespace-nowrap tabular-nums";

function usePop(color: string) {
  const [text, setText] = useState<string | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function show(next: string) {
    setText(next);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setText(null), 900);
  }
  const hint: ReactNode = text ? (
    <span className="byte-action-pop pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 text-xs font-semibold whitespace-nowrap" style={{ color }}>
      {text}
    </span>
  ) : null;
  return { hint, show };
}

export function LoopCount({ count }: { count: number }) {
  const { hint, show } = usePop("#08F7D6");
  const label = count === 1 ? "This video has 1 loop" : `This video has ${count} loops`;
  return (
    <span className="relative">
      {hint}
      <button type="button" onClick={() => show(label)} className={actionClass} aria-label={label}>
        <LoopIcon className="size-5 text-mint" />
        <span className="text-white">{count}</span>
      </button>
    </span>
  );
}

export function LikeButton({
  post,
  overlay = false,
  onTap,
}: {
  post: Post;
  overlay?: boolean;
  onTap?: (event: MouseEvent<HTMLButtonElement>, liked: boolean) => void;
}) {
  const { liked, toggleLike } = useByte();
  const on = liked.includes(post.id);
  const count = likeCount(post, liked);

  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Unlike, ${count} likes` : `Like, ${count} likes`}
      onClick={(event) => {
        const next = !on;
        toggleLike(post.id);
        onTap?.(event, next);
      }}
      className={cn(
        actionClass,
        overlay ? "text-fg" : "min-w-11 rounded-full border px-3",
        !overlay && (on ? "border-pink text-pink" : "border-line bg-surface text-fg"),
      )}
    >
      <Heart className={cn("size-5 fill-current", on ? "text-pink" : overlay ? "text-white" : "text-pink")} aria-hidden="true" />
      {overlay ? <span className="sr-only">{on ? "Liked" : "Like"}</span> : <span>{on ? "Liked" : "Like"}</span>}
      <span className="text-white">{count}</span>
    </button>
  );
}

export function RebyteButton({ post, overlay = false }: { post: Post; overlay?: boolean }) {
  const { rebyted, toggleRebyte } = useByte();
  const { hint, show } = usePop("#08F7D6");
  const on = rebyted.includes(post.id);
  const count = rebyteCount(post, rebyted);

  return (
    <span className="relative">
      {overlay && hint}
      <button
        type="button"
        aria-pressed={on}
        aria-label={on ? `Undo rebyte, ${count} rebytes` : `Rebyte, ${count} rebytes`}
        onClick={() => {
          const next = !on;
          toggleRebyte(post.id);
          if (overlay) show(next ? "Rebyted" : "Undone");
        }}
        className={cn(
          actionClass,
          overlay ? (on ? "text-mint" : "text-white") : "min-w-11 rounded-full border px-3",
          !overlay && (on ? "border-mint text-mint" : "border-line bg-surface text-fg"),
        )}
      >
        <Repeat2 className={cn("size-5", on ? "text-mint" : "text-white")} aria-hidden="true" />
        {overlay ? <span className="sr-only">{on ? "Rebyted" : "Rebyte"}</span> : <span>{on ? "Rebyted" : "Rebyte"}</span>}
        <span className="text-white">{count}</span>
      </button>
    </span>
  );
}

export function FollowButton({
  author,
  compact = false,
  className,
}: {
  author: string;
  compact?: boolean;
  className?: string;
}) {
  const { following, toggleFollow, handle } = useByte();
  if (!author || author === handle) return null;
  const on = following.includes(author);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Following ${author}` : `Follow ${author}`}
      onClick={() => toggleFollow(author)}
      className={cn(
        "tap shrink-0 font-extrabold tracking-tight",
        compact ? "grid size-7 place-items-center rounded-lg text-lg leading-none" : "h-7 rounded-lg px-3 text-xs",
        on ? "bg-violet text-white" : "bg-white text-[#0d0814]",
        className,
      )}
    >
      {compact ? (on ? "✓" : "+") : on ? "Following" : "Follow"}
    </button>
  );
}

export function CommentLink({ threadId, count }: { threadId: string; count: number }) {
  return (
    <Link
      to="/thread/$threadId"
      params={{ threadId }}
      aria-label={`${count} ${count === 1 ? "reply" : "replies"}`}
      className={cn(actionClass, "text-fg")}
    >
      <svg viewBox="0 0 52 42" className="size-5" aria-hidden="true">
        <path
          fill="currentColor"
          d="M12 4.5h28a7.5 7.5 0 0 1 7.5 7.5v11A7.5 7.5 0 0 1 40 30.5H23.5L15 38v-7.5H12A7.5 7.5 0 0 1 4.5 23V12A7.5 7.5 0 0 1 12 4.5Z"
        />
      </svg>
      <span className="text-white">{count}</span>
    </Link>
  );
}