import { useEffect, useMemo, useRef, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Heart, Repeat2, Volume2, VolumeX } from "lucide-react";
import { ClipView } from "@/components/byte/clip-view";
import { CommentLink, FollowButton, LikeButton, LoopCount, RebyteButton } from "@/components/byte/engage";
import { AuthorName, Avatar } from "@/components/byte/mark";
import { ModMenu } from "@/components/byte/mod";
import { boardById, boardForText, formatWhen, openingPost, replyCount, selectThreads } from "@/lib/byte/model";
import { useByte } from "@/lib/byte/store";
import { loadPublicVideos } from "@/lib/byte/atproto";

export const Route = createFileRoute("/")({ component: FeedPage });

function FeedPage() {
  const { threads, posts, filters, setFilters, liked, rebyted, openComposer, interests, bumpLoop, toggleLike, handle, avatar, ring, addRemoteVideos, setLiveCount } = useByte();
  const reactions = useMemo(() => ({ liked, rebyted }), [liked, rebyted]);
  const visible = useMemo(() => {
    const sorted = selectThreads(threads, posts, filters, reactions);
    if (filters.boardId !== "all" || filters.q.trim() || interests.length === 0) return sorted;
    const top = sorted.filter((thread) => interests.includes(thread.boardId));
    const rest = sorted.filter((thread) => !interests.includes(thread.boardId));
    return [...top, ...rest];
  }, [threads, posts, filters, reactions, interests]);
  const [loops, setLoops] = useState<Record<string, number>>({});
  const [burst, setBurst] = useState<{ id: string; x: number; y: number } | null>(null);
  const [speaker, setSpeaker] = useState<"on" | "off" | null>(null);
  const held = useRef(false);
  const holdTimer = useRef<number | null>(null);
  const tapTimer = useRef<number | null>(null);
  const lastTap = useRef(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [motionOk, setMotionOk] = useState(true);
  const ratios = useRef(new Map<string, number>());
  const nodes = useRef(new Map<string, Element>());

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setMotionOk(!media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    let stop = false;
    void loadPublicVideos()
      .then((videos) => {
        if (stop) return;
        setLiveCount(videos.length);
        const groups = new Map<string, typeof videos>();
        for (const video of videos) {
          const id = boardForText(`${video.text} ${video.displayName}`);
          const list = groups.get(id) ?? [];
          list.push(video);
          groups.set(id, list);
        }
        for (const [id, list] of groups) addRemoteVideos(list, id as (typeof interests)[number]);
      })
      .catch(() => {
        if (!stop) setLiveCount(0);
      });
    return () => {
      stop = true;
    };
  }, [interests, addRemoteVideos, setLiveCount]);

  useEffect(() => {
    setPaused(false);
  }, [activeId]);

  useEffect(() => {
    ratios.current = new Map();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.getAttribute("data-thread");
          if (!id) continue;
          ratios.current.set(id, entry.isIntersecting ? entry.intersectionRatio : 0);
        }
        let best: string | null = null;
        let bestRatio = 0.45;
        for (const [id, ratio] of ratios.current) {
          if (ratio > bestRatio) {
            best = id;
            bestRatio = ratio;
          }
        }
        setActiveId(best);
      },
      { threshold: [0, 0.5, 0.75, 1] },
    );
    for (const node of nodes.current.values()) observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  const filtered = filters.boardId !== "all" || filters.q.trim().length > 0;
  const filterLabel =
    filters.q.trim() ||
    (filters.boardId === "all" ? "" : (boardById(filters.boardId)?.name ?? ""));

  if (visible.length === 0) {
    return (
      <main className="flex min-h-dvh flex-col justify-end px-5 pb-32">
        <h1 className="text-4xl leading-none font-extrabold tracking-tight">Nothing in this loop</h1>
        <p className="mt-3 text-sm text-muted">This loop is empty. Post a byte and it plays here.</p>
        <button
          type="button"
          onClick={() =>
            openComposer({
              mode: "thread",
              boardId: filters.boardId === "all" ? undefined : filters.boardId,
            })
          }
          className="tap mt-6 h-12 rounded-full bg-violet px-5 text-sm font-bold text-white"
        >
          Post a byte
        </button>
      </main>
    );
  }

  return (
    <main className="byte-feed">
      {filtered && (
        <button
          type="button"
          onClick={() => setFilters({ boardId: "all", q: "" })}
          className="tap fixed top-3 left-1/2 z-30 h-11 -translate-x-1/2 rounded-full bg-surface/90 px-4 text-sm font-semibold text-fg backdrop-blur-md"
        >
          {filterLabel} · Clear
        </button>
      )}
      {visible.map((thread) => {
        const post = openingPost(thread, posts);
        if (!post) return null;
        const replies = replyCount(thread, posts);
        const playing = motionOk && activeId === thread.id && !paused;
        const youRebyted = rebyted.includes(post.id);
        return (
          <article
            key={thread.id}
            data-thread={thread.id}
            className="byte-slide"
            ref={(node) => {
              if (node) nodes.current.set(thread.id, node);
              else nodes.current.delete(thread.id);
            }}
          >
            <ClipView
              source={post.source}
              label={thread.title}
              playing={playing}
              fill
              muted={muted}
              onLoop={() => {
                setLoops((current) => ({ ...current, [thread.id]: (current[thread.id] ?? 0) + 1 }));
                bumpLoop(post.id);
              }}
            />
            <button
              type="button"
              aria-label="Video controls"
              onPointerDown={() => {
                held.current = false;
                holdTimer.current = window.setTimeout(() => {
                  held.current = true;
                  setPaused(true);
                }, 320);
              }}
              onPointerUp={() => {
                if (holdTimer.current) window.clearTimeout(holdTimer.current);
                if (held.current) {
                  held.current = false;
                  setPaused(false);
                }
              }}
              onClick={(event) => {
                if (held.current) return;
                const now = Date.now();
                if (now - lastTap.current < 280) {
                  lastTap.current = 0;
                  if (tapTimer.current) window.clearTimeout(tapTimer.current);
                  if (!liked.includes(post.id)) toggleLike(post.id);
                  const rect = event.currentTarget.getBoundingClientRect();
                  setBurst({ id: thread.id, x: event.clientX - rect.left, y: event.clientY - rect.top });
                  if (typeof navigator.vibrate === "function") navigator.vibrate(12);
                  window.setTimeout(() => setBurst((current) => (current?.id === thread.id ? null : current)), 760);
                  return;
                }
                lastTap.current = now;
                tapTimer.current = window.setTimeout(() => {
                  setMuted((value) => {
                    setSpeaker(value ? "on" : "off");
                    return !value;
                  });
                  window.setTimeout(() => setSpeaker(null), 700);
                }, 280);
              }}
              className="absolute inset-0 z-10"
            />
            {burst?.id === thread.id && (
              <Heart
                className="byte-live byte-heart pointer-events-none absolute z-20 size-24 fill-pink text-pink"
                style={{ left: burst.x, top: burst.y }}
              />
            )}
            {speaker && activeId === thread.id && (
              <span className="pointer-events-none absolute top-16 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full bg-void/70 px-3 py-2 text-sm font-semibold">
                {speaker === "on" ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
                {speaker === "on" ? "Sound on" : "Muted"}
              </span>
            )}
            <div className="byte-scrim pointer-events-none absolute inset-x-0 bottom-0 z-20 px-4 pt-24 pb-28">
              <div className="pointer-events-auto">
                {youRebyted && (
                  <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-mint">
                    <Repeat2 className="size-4" aria-hidden="true" />
                    you rebyted
                  </p>
                )}
                <h2 className="text-lg leading-snug font-semibold text-fg">{thread.title}</h2>
                <div className="mt-3 flex items-center gap-2">
                  <div className="relative shrink-0">
                    <Link to={post.author === handle ? "/you" : "/u/$handle"} params={post.author === handle ? undefined : { handle: post.author }} className="block">
                      <Avatar
                        name={post.author}
                        src={post.author === handle ? avatar : undefined}
                        ring={post.author === handle ? ring : "violet"}
                      />
                    </Link>
                    <div className="absolute top-[24px] left-[24px]">
                      <FollowButton author={post.author} compact className="size-4 rounded-md text-xs leading-none" />
                    </div>
                  </div>
                  <p className="min-w-0 flex-1 truncate text-sm">
                    <AuthorName name={post.author} />
                    <span className="text-muted"> </span>
                    <time dateTime={thread.createdAt} className="text-muted" suppressHydrationWarning>
                      {formatWhen(thread.createdAt)}
                    </time>
                  </p>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <LoopCount count={(loops[thread.id] ?? 0) + (playing ? 1 : 0)} />
                    <RebyteButton post={post} overlay />
                    <CommentLink threadId={thread.id} count={replies} />
                    <LikeButton
                      post={post}
                      overlay
                      onTap={(event, likedNow) => {
                        if (!likedNow) return;
                        const node = nodes.current.get(thread.id);
                        if (!node) return;
                        const rect = node.getBoundingClientRect();
                        setBurst({ id: thread.id, x: event.clientX - rect.left, y: event.clientY - rect.top });
                        if (typeof navigator.vibrate === "function") navigator.vibrate(12);
                        window.setTimeout(() => setBurst((current) => (current?.id === thread.id ? null : current)), 760);
                      }}
                    />
                    <ModMenu author={post.author} postId={post.id} />
                  </div>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </main>
  );
}
