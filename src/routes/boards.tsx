import { useEffect, useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { getSession, loadPublicVideos, searchVideos, videoMatches } from "@/lib/byte/atproto";
import { LoopIcon } from "@/components/byte/loop-icon";
import { cn } from "@/lib/cn";
import { BOARD_PICKS, boardById, boardForText, formatWhen, openingPost, replyCount, selectThreads, sourcePoster, type BoardId } from "@/lib/byte/model";
import { useByte } from "@/lib/byte/store";

export const Route = createFileRoute("/boards")({ component: ExplorePage });

function ExplorePage() {
  const { threads, posts, filters, setFilters, liked, rebyted, interests, saveInterests, addRemoteVideos, rank, banner, setBanner, setLiveCount } = useByte();
  const reactions = useMemo(() => ({ liked, rebyted }), [liked, rebyted]);
  const visible = useMemo(
    () => selectThreads(threads, posts, { ...filters, sort: "hot" }, reactions),
    [threads, posts, filters, reactions],
  );
  const featured = useMemo(() => {
    const pool = interests.length ? visible.filter((thread) => interests.includes(thread.boardId)) : visible;
    const ranked = [...(pool.length ? pool : visible)].sort((a, b) => {
      const left = openingPost(a, posts)?.likes ?? 0;
      const right = openingPost(b, posts)?.likes ?? 0;
      return right - left;
    });
    return ranked[0];
  }, [visible, interests, posts]);
  const featuredPost = featured ? openingPost(featured, posts) : undefined;
  const poster = featuredPost ? sourcePoster(featuredPost.source) : null;
  const lane = filters.boardId === "all" ? "Trending" : (boardById(filters.boardId)?.name ?? "Trending");
  const picked = filters.boardId === "all" ? null : boardById(filters.boardId);

  useEffect(() => {
    let stop = false;
    void loadPublicVideos()
      .then((videos) => {
        if (stop) return;
        setLiveCount(videos.length);
        const groups = new Map<BoardId, typeof videos>();
        for (const video of videos) {
          const id = boardForText(`${video.text} ${video.displayName}`);
          const list = groups.get(id) ?? [];
          list.push(video);
          groups.set(id, list);
        }
        for (const [id, list] of groups) addRemoteVideos(list, id);
      })
      .catch(() => {
        if (!stop) setLiveCount(0);
      });
    return () => {
      stop = true;
    };
  }, [addRemoteVideos, setLiveCount]);

  useEffect(() => {
    const query = filters.q.trim() || (filters.boardId === "all" ? "" : (boardById(filters.boardId)?.name ?? ""));
    if (!query) return;
    let stop = false;
    void (async () => {
      try {
        const session = getSession();
        const videos = session
          ? await searchVideos(query, session.accessJwt)
          : (await loadPublicVideos()).filter((video) => videoMatches(video, query));
        if (!stop) addRemoteVideos(videos, filters.boardId === "all" ? undefined : filters.boardId);
      } catch {
        /* keep the boards that are already on this phone */
      }
    })();
    return () => {
      stop = true;
    };
  }, [filters.q, filters.boardId, addRemoteVideos]);

  if (picked && filters.boardId !== "all") {
    const boardId = filters.boardId;
    const followingBoard = interests.includes(boardId);
    return (
      <main>
        <div className="flex items-center gap-3 rounded-2xl bg-violet p-4 text-white">
          <BoardGlyph id={boardId} className="size-8 shrink-0" />
          <div className="min-w-0">
            <h1 className="text-2xl leading-none font-extrabold tracking-tight">{picked.name}</h1>
            <p className="mt-1 text-sm text-white/90">{picked.line}</p>
          </div>
          <button
            type="button"
            onClick={() => saveInterests(followingBoard ? interests.filter((id) => id !== boardId) : [...interests, boardId])}
            className="tap ml-auto h-9 shrink-0 rounded-full bg-white px-3 text-xs font-bold text-[#0d0814]"
          >
            {followingBoard ? "In your loop" : "Add board"}
          </button>
        </div>
        {visible.length === 0 ? (
          <p className="mt-6 text-sm text-muted">Nothing on this board yet.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {visible.map((thread) => {
              const post = openingPost(thread, posts);
              const poster = post ? sourcePoster(post.source) : null;
              const bytes = replyCount(thread, posts) + 1;
              return (
                <li key={thread.id} className="overflow-hidden rounded-2xl border border-line bg-surface">
                  <Link to="/thread/$threadId" params={{ threadId: thread.id }} className="block">
                    <span className="relative block aspect-[16/9] bg-void">
                      {poster && <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover" />}
                    </span>
                    <span className="block px-3 py-3">
                      <span className="block font-extrabold">{thread.title}</span>
                      <span className="mt-1 block text-sm text-muted">
                        {post?.author} · {bytes} {bytes === 1 ? "byte" : "bytes"} in strand
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    );
  }

  return (
    <main>
      {featured && (
        <ExploreBanner
          threadId={featured.id}
          title={featured.title}
          lane={lane}
          poster={poster}
          banner={banner}
          mod={rank === "owner"}
          threads={visible.map((thread) => ({ id: thread.id, title: thread.title }))}
          onSave={setBanner}
        />
      )}

      <label className="relative mt-4 block">
        <span className="sr-only">Search bytes</span>
        <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-faint" />
        <input
          value={filters.q}
          onChange={(event) => setFilters({ q: event.target.value })}
          placeholder="Titles, people, boards"
          className="field-input pr-4 pl-11"
        />
      </label>

      <div className="mt-6 flex items-center justify-between">
        <h2 className="text-xl font-bold">Trending Strands</h2>
        {filters.boardId !== "all" && (
          <button type="button" onClick={() => setFilters({ boardId: "all" })} className="text-sm font-semibold text-violet">
            All
          </button>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">
        {filters.boardId === "all" ? "What's moving in the loop right now." : boardById(filters.boardId)?.line}
      </p>

      {visible.length === 0 ? (
        <p className="mt-6 text-sm text-muted">Nothing in this lane yet.</p>
      ) : (
        <ul className="mt-2">
          {visible.map((thread) => {
            const bytes = replyCount(thread, posts) + 1;
            return (
              <li key={thread.id} className="border-b border-line">
                <Link
                  to="/thread/$threadId"
                  params={{ threadId: thread.id }}
                  className="flex min-h-16 items-center justify-between gap-3 py-3"
                >
                  <span>
                    <span className="block font-semibold">{thread.title}</span>
                    <span className="mt-1 block text-sm text-muted">
                      <span className="font-semibold text-faint">{boardById(thread.boardId)?.name}</span>
                      {" · "}
                      {bytes} {bytes === 1 ? "byte" : "bytes"} in strand
                    </span>
                  </span>
                  <time dateTime={thread.createdAt} className="shrink-0 text-sm text-faint" suppressHydrationWarning>
                    {formatWhen(thread.createdAt)}
                  </time>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="mt-8 text-xl font-bold">Byte Boards</h2>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {BOARD_PICKS.map((id) => {
          const board = boardById(id);
          const count = threads.filter((thread) => thread.boardId === id).length;
          const on = filters.boardId === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => setFilters({ boardId: on ? "all" : id })}
              className={cn(
                "byte-board tap flex min-h-28 flex-col items-start justify-between rounded-[14px] border p-3 text-left",
                on ? "border-violet bg-violet text-white" : "border-line bg-surface text-white hover:border-violet hover:bg-violet",
              )}
            >
              <BoardGlyph id={id} className="byte-board-icon size-7" />
              <span>
                <span className="block font-bold">{board?.name}</span>
                <span className={cn("mt-1 block text-xs", on ? "text-white" : "text-faint")}>
                  {count} {count === 1 ? "strand" : "strands"}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </main>
  );
}

function BoardIcon({ d, className }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="currentColor" d={d} />
    </svg>
  );
}

const BOARD_ICONS: Record<BoardId, string> = {
  gaming: "M7 9h10a4 4 0 0 1 3.9 4.8l-.6 2.6a2.4 2.4 0 0 1-2.3 1.8h-1.1l-.7-1.6H7.8l-.7 1.6H6a2.4 2.4 0 0 1-2.3-1.8l-.6-2.6A4 4 0 0 1 7 9Zm.4 2.6h1.3v1.1h1.1v1.3H8.7v1.1H7.4v-1.1H6.3v-1.3h1.1v-1.1Zm8.3 1.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm2.2-1.3a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z",
  cuts: "",
  comedy: "M12 3.2a8.8 8.8 0 1 0 0 17.6 8.8 8.8 0 0 0 0-17.6ZM8.6 10.2a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Zm6.8 0a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4ZM12 16.8c2.1 0 3.6-1.1 4.2-2.2H7.8c.6 1.1 2.1 2.2 4.2 2.2Z",
  skits: "M4 8.2 9.2 5l4.8 2.4L9.2 10 4 8.2Zm10.8-.8L19.6 5 24 7.6l-4.4 2.2-4.8-2.4ZM4 11.2l5.2 2.6v5.2L4 16.4v-5.2Zm15.2 2.6 4.8-2.4v5.2l-4.8 2.4v-5.2Z",
  music: "M9 17.6a2.6 2.6 0 1 1-2-2.5V6.4l10-2v8.6a2.6 2.6 0 1 1-2-2.5V6.2l-6 1.2v7.6c.6.3 1 .8 1.4 1.4.2.4.4.8.6 1.2Z",
  soundbytes: "M4 10h2.2v4H4v-4Zm3.4-2.2h2.2v8.4H7.4V7.8Zm3.4 3.2h2.2v2H10.8v-2Zm3.4-4.4h2.2v10.8h-2.2V6.6Zm3.4 2.2h2.2v6.4h-2.2V8.8ZM21 10h2.2v4H21v-4Z",
  movies: "M4 7.2h16v2.2H4V7.2Zm1.2-2.4 2.2 2.4H5.2L3.6 4.8h1.6Zm5.2 0 2.2 2.4H10.4L8.8 4.8h1.6Zm5.2 0 2.2 2.4h-2.2L15.2 4.8h.4ZM4 11h16v8.2a1.4 1.4 0 0 1-1.4 1.4H5.4A1.4 1.4 0 0 1 4 19.2V11Z",
  tv: "M5 6.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Zm3.2 14h7.6l.8 1.6H7.4l.8-1.6Z",
  night: "M14.2 3.1a8.4 8.4 0 1 0 6.6 13.4A7.2 7.2 0 0 1 14.2 3.1Z",
  gear: "M8.2 3.5h7.6l.6 2.2 2 .8 1.8-1.2 2.2 2.2-1.2 1.8.8 2 2.2.6v2.2l-2.2.6-.8 2 1.2 1.8-2.2 2.2-1.8-1.2-2 .8-.6 2.2H8.2l-.6-2.2-2-.8-1.8 1.2-2.2-2.2 1.2-1.8-.8-2-2.2-.6V10l2.2-.6.8-2L2.6 5.6l2.2-2.2 1.8 1.2 2-.8.6-2.2Zm3.8 6.1a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8Z",
  ai: "M12 3.2 13.4 8l4.8 1.4L13.4 10.8 12 15.6 10.6 10.8 5.8 9.4 10.6 8 12 3.2Zm6.2 9.2.8 2.6 2.6.8-2.6.8-.8 2.6-.8-2.6-2.6-.8 2.6-.8.8-2.6ZM6.4 14.2l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2Z",
  art: "M12 3.4a8.6 8.6 0 0 0-1.2 17.1c.7.1 1.2-.4 1.2-1.1 0-.5-.3-.9-.6-1.2-.4-.4-.6-.8-.6-1.3 0-.8.7-1.4 1.5-1.4H14a4.6 4.6 0 0 0 4.6-4.6A7.6 7.6 0 0 0 12 3.4ZM8.2 10.2a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2Zm2.4-2.8a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2Zm3.6-.2a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2Zm2.8 2.2a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2Z",
  loops: "M8 7.2h6.2A4.8 4.8 0 0 1 16.6 16H10.2v2.2l-4.4-3.2 4.4-3.2V14h5.2a2.4 2.4 0 0 0 0-4.8H8V7.2Zm8 9.6h-6.2v2.2h6.2a4.8 4.8 0 0 0 0-9.6H9.6V12l4.4-3.2V6.6h2a7 7 0 0 1 0 10.2Z",
  field: "M3.5 18.5 9 8.8l3.4 4.4 2.2-2.8L20.5 18.5H3.5Z",
  sports: "M12 3.4a8.6 8.6 0 1 0 0 17.2 8.6 8.6 0 0 0 0-17.2Zm0 1.8c1.6 2.2 2.4 4.6 2.4 6.8s-.8 4.6-2.4 6.8c-1.6-2.2-2.4-4.6-2.4-6.8s.8-4.6 2.4-6.8ZM5.6 9.2h2.4c.3-1 .8-1.9 1.4-2.7A6.8 6.8 0 0 0 5.6 9.2Zm0 5.6a6.8 6.8 0 0 0 3.8 2.7c-.6-.8-1.1-1.7-1.4-2.7H5.6Zm10.4 2.7a6.8 6.8 0 0 0 3.8-2.7h-2.4c-.3 1-.8 1.9-1.4 2.7Zm2.4-4.5h2.4a6.8 6.8 0 0 0-3.8-2.7c.6.8 1.1 1.7 1.4 2.7Z",
  food: "M8 3.5v7.2a2.2 2.2 0 0 1-1.6 2.1V20h2.2v-7.2A2.2 2.2 0 0 1 7 10.7V3.5H8Zm3.2 0v6.4h1.6V3.5h1.8v6.4h1.6V3.5H18v6.8a3.4 3.4 0 0 1-2.4 3.2V20h-2.2v-6.5a3.4 3.4 0 0 1-2.4-3.2V3.5h.2Z",
  cars: "M5.2 13.2 7 8.6A2.4 2.4 0 0 1 9.2 7h5.6a2.4 2.4 0 0 1 2.2 1.6l1.8 4.6H5.2ZM4 14.6h16v3.2a1.2 1.2 0 0 1-1.2 1.2h-.6a1.8 1.8 0 0 1-3.4 0H9.2a1.8 1.8 0 0 1-3.4 0h-.6A1.2 1.2 0 0 1 4 17.8v-3.2Z",
  pets: "M8.2 6.2a1.8 1.8 0 1 1-3.2 1.6 1.8 1.8 0 0 1 3.2-1.6Zm5.4-1.4a1.8 1.8 0 1 1-1.6 3.2 1.8 1.8 0 0 1 1.6-3.2Zm5.2 1.4a1.8 1.8 0 1 1-1.6 3.2 1.8 1.8 0 0 1 1.6-3.2ZM6.4 11.2a1.7 1.7 0 1 1-2.6 2.2 1.7 1.7 0 0 1 2.6-2.2Zm12.8 0a1.7 1.7 0 1 1 .8 3.2 1.7 1.7 0 0 1-.8-3.2ZM12 11.4c2.8 0 5.2 1.8 5.6 4.2.3 1.8-1.2 3.6-3.2 4.2-1.6.4-2.4.2-2.4.2s-.8.2-2.4-.2c-2-.6-3.5-2.4-3.2-4.2.4-2.4 2.8-4.2 5.6-4.2Z",
  fashion: "M8.2 4.2 12 6.4l3.8-2.2 2.4 1.6-2.2 2.2 3.2 2.4v9.4H4.8V10.4l3.2-2.4-2.2-2.2 2.4-1.6Z",
  dance: "M13.2 4.6a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 0 1 3.2 0ZM8.4 10.2l2.4-1.2 1.4 2.2 2.2-1.6 2.8 1.4-.8 1.6-2.2-.8-1.2 2.2 2.4 3.2-1.8.8-2.2-3-1.4 1.6-2.6-2.2 1.4-2.6-1.2 2.4Z",
  horror: "M12 3.2c-3.6 0-6.4 2.6-6.4 6.6v5.4l1.6 1.4V20l2.2-1.6L12 20l2.6-1.6L16.8 20v-3.4l1.6-1.4V9.8c0-4-2.8-6.6-6.4-6.6Zm-2.2 6.2a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Zm4.4 0a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4ZM12 15.2c1.2 0 2-.6 2.2-1.2H9.8c.2.6 1 1.2 2.2 1.2Z",
  anime: "M5 8.2 9.2 7l1.2-4.2L12 7.2l4.2-.8L14.6 10l2.6 3.4-4.4-.4L11 16.4 9.6 12.6 5.2 12 8.2 9.6 5 8.2Zm10.4 6.6 1.2 2.8 2.8.6-2.2 1.6.8 2.8-2.4-1.6-2.4 1.6.8-2.8-2.2-1.6 2.8-.6 1.2-2.8Z",
  travel: "M12 3.2c2.6 0 4.8 2 4.8 4.8 0 3.6-4.8 8.8-4.8 8.8S7.2 11.6 7.2 8c0-2.8 2.2-4.8 4.8-4.8Zm0 2.4a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4ZM6.4 18.2h11.2v1.8H6.4v-1.8Z",
  diy: "M13.2 3.4 14.6 8l2.2 1.2 3.4-2 1.6 1.6-2 3.4 1.2 2.2 4.6 1.4-1.4 4.6-2.2 1.2 2 3.4-1.6 1.6-3.4-2-1.2 2.2-1.4 4.6-4.6-1.4-2.2-1.2-3.4 2-1.6-1.6 2-3.4-1.2-2.2L3.4 14.6 4.8 10l2.2-1.2-2-3.4L6.6 3.8l3.4 2 1.2-2.2 2-1.2Z",
  science: "M9.2 3.4h1.8v5.2L6.4 16.8a3.6 3.6 0 0 0 3.2 5.4h4.8a3.6 3.6 0 0 0 3.2-5.4l-4.6-8.2V3.4h1.8V2H9.2v1.4Zm1.2 6.2h3.2l3.6 6.4a2 2 0 0 1-1.8 3H8.6a2 2 0 0 1-1.8-3l3.6-6.4Z",
  nature: "M12 3.2C8 7.2 6.4 11 6.4 14.2a5.6 5.6 0 0 0 11.2 0C17.6 11 16 7.2 12 3.2Zm-.8 7.4v9.2h1.6v-9.2c1.2 1.4 2.2 2.8 2.6 4.2-1.6-.2-2.8.2-4.2.8-1.4-.6-2.6-1-4.2-.8.4-1.4 1.4-2.8 2.6-4.2.6.6 1.1 1.1 1.6 1.8Z",
  street: "M4 19.5V9.2L8.2 6h3.2v3.2h1.2V6h3.2L20 9.2v10.3H4Zm2.2-2.2h3.2v-3.4H6.2v3.4Zm5.2 0h2.4v-3.4h-2.4v3.4Zm4.4 0H16v-3.4h-2.2v3.4Z",
  asmr: "M5 12.2a7 7 0 0 1 14 0v4.2a2.2 2.2 0 0 1-2.2 2.2h-1.4v-5.2H16a4 4 0 0 0-8 0h.6v5.2H7.2A2.2 2.2 0 0 1 5 16.4v-4.2Z",
  fitness: "M4.2 9.2h2.2v5.6H4.2V9.2Zm2.8-1.6h1.6v8.8H7V7.6Zm2.2 2h5.6v4.8H9.2V9.6Zm6.2-2h1.6v8.8h-1.6V7.6Zm2.2 1.6h2.2v5.6h-2.2V9.2Z",
  memes: "M5 5.5h10.4A3.6 3.6 0 0 1 19 9.1v4.2a3.6 3.6 0 0 1-3.6 3.6H11l-3.4 2.8v-2.8H5a3.6 3.6 0 0 1-3.6-3.6V9.1A3.6 3.6 0 0 1 5 5.5Zm2.2 3.2a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Zm5.2 0a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2ZM8.2 12.4c.6 1.2 1.6 1.8 2.6 1.8s2-.6 2.6-1.8H8.2Z",
  photo: "M8.2 6.2 9.4 4.4h5.2l1.2 1.8H18a2 2 0 0 1 2 2v9.2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8.2a2 2 0 0 1 2-2h2.2ZM12 9.2a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2Z",
  stories: "M6.2 3.6h8.4l4.2 4.2V20a1.4 1.4 0 0 1-1.4 1.4H6.2A1.4 1.4 0 0 1 4.8 20V5A1.4 1.4 0 0 1 6.2 3.6Zm7.6 1.2v3.6h3.6l-3.6-3.6ZM7.6 12.2h8.8v1.6H7.6v-1.6Zm0 3.2h6.4v1.6H7.6v-1.6Z",
};

function BoardGlyph({ id, className }: { id: BoardId; className?: string }) {
  if (id === "cuts") return <LoopIcon className={className} />;
  return <BoardIcon className={className} d={BOARD_ICONS[id]} />;
}

type BannerMode = ReturnType<typeof useByte>["banner"];

function ExploreBanner({
  threadId,
  title,
  lane,
  poster,
  banner,
  mod,
  threads,
  onSave,
}: {
  threadId: string;
  title: string;
  lane: string;
  poster: string | null;
  banner: BannerMode;
  mod: boolean;
  threads: { id: string; title: string }[];
  onSave: (banner: BannerMode) => void;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<BannerMode["mode"]>(banner.mode);
  const [badge, setBadge] = useState(banner.mode === "announcement" ? banner.badge : "ANNOUNCEMENT");
  const [headline, setHeadline] = useState(banner.mode === "announcement" || banner.mode === "ad" ? banner.headline : "");
  const [subtitle, setSubtitle] = useState(banner.mode === "announcement" ? banner.subtitle : "");
  const [accent, setAccent] = useState<"violet" | "pink" | "mint">(banner.mode === "announcement" ? banner.accent : "violet");
  const [href, setHref] = useState(banner.mode === "announcement" || banner.mode === "ad" ? banner.href : "");
  const [image, setImage] = useState(banner.mode === "ad" ? banner.image : "");
  const [cta, setCta] = useState(banner.mode === "ad" ? banner.cta : "Open");
  const [featureId, setFeatureId] = useState(banner.mode === "feature" ? banner.threadId : threadId);
  const [featureTitle, setFeatureTitle] = useState(banner.mode === "feature" ? banner.title : title);
  const accentClass = accent === "pink" ? "text-pink" : accent === "mint" ? "text-mint" : "text-violet";
  const featured = banner.mode === "feature" ? threads.find((thread) => thread.id === banner.threadId) : undefined;
  const showTitle = banner.mode === "announcement" || banner.mode === "ad" ? banner.headline : banner.mode === "feature" ? banner.title || featured?.title || title : title;
  const showLane = banner.mode === "announcement" ? banner.badge : banner.mode === "ad" ? "AD" : banner.mode === "feature" ? "FEATURED" : lane;
  const showPoster = banner.mode === "ad" && banner.image ? banner.image : poster;
  const target = banner.mode === "feature" && banner.threadId ? banner.threadId : threadId;
  const external = banner.mode === "announcement" || banner.mode === "ad" ? banner.href : banner.mode === "feature" ? banner.href : "";

  return (
    <div className="relative">
      {external ? (
        <a href={external} className="relative block overflow-hidden rounded-3xl border border-line">
          <BannerFace poster={showPoster} lane={showLane} title={showTitle} accentClass={banner.mode === "announcement" ? accentClass : "text-violet"} subtitle={banner.mode === "announcement" ? banner.subtitle : banner.mode === "ad" ? banner.cta : "Open strand"} />
        </a>
      ) : (
        <Link to="/thread/$threadId" params={{ threadId: target }} className="relative block overflow-hidden rounded-3xl border border-line">
          <BannerFace poster={showPoster} lane={showLane} title={showTitle} accentClass="text-violet" subtitle="Open strand" />
        </Link>
      )}
      {mod && (
        <button type="button" onClick={() => setOpen(true)} className="tap absolute top-3 right-3 z-10 rounded-full bg-violet px-3 py-1 text-xs font-bold text-white">
          Edit Banner
        </button>
      )}
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-void/70">
          <form
            className="byte-sheet max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-bg px-5 pt-5 pb-8"
            onSubmit={(event) => {
              event.preventDefault();
              if (mode === "auto") onSave({ mode: "auto" });
              if (mode === "announcement") onSave({ mode, badge: badge || "ANNOUNCEMENT", headline, subtitle, accent, href });
              if (mode === "ad") onSave({ mode, image, headline, cta, href });
              if (mode === "feature") onSave({ mode, threadId: featureId, title: featureTitle, href });
              setOpen(false);
            }}
          >
            <h2 className="text-2xl font-extrabold">Explore Banner Studio</h2>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {(["auto", "announcement", "ad", "feature"] as const).map((item) => (
                <button key={item} type="button" onClick={() => setMode(item)} className={cn("tap h-10 rounded-full text-xs font-bold", mode === item ? "bg-violet text-white" : "border border-line text-faint")}>
                  {item === "auto" ? "Auto-Trending" : item === "announcement" ? "Announcement" : item === "ad" ? "Ad / Promo" : "Feature a Video"}
                </button>
              ))}
            </div>
            {mode === "announcement" && (
              <div className="mt-4 flex flex-col gap-2">
                <input value={badge} onChange={(event) => setBadge(event.target.value)} placeholder="ANNOUNCEMENT" className="field-input px-4" />
                <input value={headline} onChange={(event) => setHeadline(event.target.value)} placeholder="Headline" className="field-input px-4" />
                <input value={subtitle} onChange={(event) => setSubtitle(event.target.value)} placeholder="Subtitle" className="field-input px-4" />
                <input value={href} onChange={(event) => setHref(event.target.value)} placeholder="Optional link" className="field-input px-4" />
                <div className="flex gap-2">
                  {(["violet", "pink", "mint"] as const).map((item) => (
                    <button key={item} type="button" onClick={() => setAccent(item)} className={cn("tap h-9 flex-1 rounded-full text-xs font-bold text-white", item === "pink" ? "bg-pink" : item === "mint" ? "bg-mint text-[#0d0814]" : "bg-violet", accent === item && "ring-2 ring-white")}>
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {mode === "ad" && (
              <div className="mt-4 flex flex-col gap-2">
                <input value={image} onChange={(event) => setImage(event.target.value)} placeholder="Image or video URL" className="field-input px-4" />
                <input value={headline} onChange={(event) => setHeadline(event.target.value)} placeholder="Headline" className="field-input px-4" />
                <input value={cta} onChange={(event) => setCta(event.target.value)} placeholder="CTA" className="field-input px-4" />
                <input value={href} onChange={(event) => setHref(event.target.value)} placeholder="Target URL" className="field-input px-4" />
              </div>
            )}
            {mode === "feature" && (
              <div className="mt-4 flex flex-col gap-2">
                <input value={featureTitle} onChange={(event) => setFeatureTitle(event.target.value)} placeholder="Feature title" className="field-input px-4" />
                <input value={href} onChange={(event) => setHref(event.target.value)} placeholder="Byte or Bluesky URL" className="field-input px-4" />
                <select value={featureId} onChange={(event) => setFeatureId(event.target.value)} className="field-input px-4">
                  {threads.map((thread) => (
                    <option key={thread.id} value={thread.id}>{thread.title}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setOpen(false)} className="tap h-12 flex-1 rounded-full border border-line font-semibold">Cancel</button>
              <button type="submit" className="tap h-12 flex-1 rounded-full bg-violet font-bold text-white">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function BannerFace({ poster, lane, title, subtitle, accentClass }: { poster: string | null; lane: string; title: string; subtitle: string; accentClass: string }) {
  return (
    <span className="relative block aspect-[16/9] bg-surface">
      {poster && <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      <span className="absolute inset-0 bg-gradient-to-t from-bg via-bg/25 to-violet/20" />
      <span className="absolute inset-x-0 bottom-0 p-4">
        <span className={cn("text-xs font-semibold tracking-wide uppercase", accentClass)}>{lane}</span>
        <span className="mt-1 block text-2xl leading-tight font-extrabold">{title}</span>
        <span className="mt-1 block text-sm font-semibold text-white">{subtitle}</span>
      </span>
    </span>
  );
}
