import { useEffect, useRef } from "react";
import { loadBoardVideos, loadPublicVideos, searchVideos, type RemoteVideo } from "./atproto";
import { BOARD_QUERIES } from "./classify";
import { BOARD_PICKS, type BoardId } from "./model";
import { useByte } from "./store";

/**
 * Multi-source live feed.
 *
 * 1. General feeds (whats-hot, plus the Video feed when signed in) and the
 *    first query of up to four priority boards (the viewer's picks) load in
 *    parallel. The feed is "failed" — and the offline accounts show — only if
 *    every one of those requests errored.
 * 2. A background sweep then runs each remaining board's search, four at a
 *    time, so every board gets real strands. A board swept in the last 30
 *    minutes that already has strands is skipped (remembered across reloads).
 */
const CONCURRENCY = 4;
const SWEEP_KEY = "byte.board.swept";
const SWEEP_TTL = 30 * 60_000;
const POPULATED = 3;

const SOURCED_BOARDS = BOARD_PICKS.filter((id) => BOARD_QUERIES[id].length > 0);
let sweepStarted = false;

function sweptAt(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(SWEEP_KEY) || "{}") as Record<string, number>;
  } catch {
    return {};
  }
}

function markSwept(board: BoardId) {
  try {
    localStorage.setItem(SWEEP_KEY, JSON.stringify({ ...sweptAt(), [board]: Date.now() }));
  } catch {
    /* storage full — the sweep just runs again next time */
  }
}

async function pool<T>(items: readonly T[], size: number, run: (item: T) => Promise<unknown>) {
  const queue = items.slice();
  await Promise.all(
    Array.from({ length: Math.min(size, queue.length) }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await run(item).catch(() => undefined);
    }),
  );
}

export function useLiveFeed(priority: readonly BoardId[]) {
  const { addRemoteVideos, setFeedState, threads } = useByte();
  const counts = useRef(new Map<BoardId, number>());
  const next = new Map<BoardId, number>();
  for (const thread of threads) next.set(thread.boardId, (next.get(thread.boardId) ?? 0) + 1);
  counts.current = next;
  const key = priority.join(",");

  useEffect(() => {
    const chosen = key ? (key.split(",") as BoardId[]).filter((id) => BOARD_QUERIES[id]?.length) : [];
    const add = (videos: RemoteVideo[]) => {
      setFeedState("live");
      addRemoteVideos(videos);
    };
    const firstWave = (chosen.length ? chosen : SOURCED_BOARDS).slice(0, CONCURRENCY);

    void (async () => {
      const results = await Promise.allSettled([
        loadPublicVideos().then(add),
        ...firstWave.map((board) =>
          loadBoardVideos(board).then((videos) => {
            markSwept(board);
            add(videos);
          }),
        ),
      ]);
      if (results.every((result) => result.status === "rejected")) {
        setFeedState("failed");
        return;
      }
      // Newly picked boards load right away even when the sweep already ran.
      await pool(chosen.slice(CONCURRENCY), CONCURRENCY, (board) => loadBoardVideos(board).then(add));
      if (sweepStarted) return;
      sweepStarted = true;
      const swept = sweptAt();
      const rest = SOURCED_BOARDS.filter((board) => !firstWave.includes(board) && !chosen.includes(board)).filter(
        (board) => !(Date.now() - (swept[board] ?? 0) < SWEEP_TTL && (counts.current.get(board) ?? 0) >= POPULATED),
      );
      await pool(rest, CONCURRENCY, (board) =>
        loadBoardVideos(board).then((videos) => {
          markSwept(board);
          add(videos);
        }),
      );
    })();
  }, [key, addRemoteVideos, setFeedState]);
}

/** Deep fetch for an opened board: every query, full size. */
export function useBoardVideos(board: BoardId | "all") {
  const { addRemoteVideos, setFeedState } = useByte();
  useEffect(() => {
    if (board === "all") return;
    void loadBoardVideos(board, true)
      .then((videos) => {
        markSwept(board);
        setFeedState("live");
        addRemoteVideos(videos);
      })
      .catch(() => undefined);
  }, [board, addRemoteVideos, setFeedState]);
}

/** Live search as the viewer types (debounced). */
export function useVideoSearch(query: string) {
  const { addRemoteVideos } = useByte();
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const timer = window.setTimeout(() => {
      void searchVideos(q, { limit: 60 })
        .then(addRemoteVideos)
        .catch(() => undefined);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [query, addRemoteVideos]);
}
