import type { BoardId, Post, Reactions, Thread } from "./model";

/**
 * Ranking for Byte strands.
 *
 * Engagement  = likes + rebytes + video replies (reply bytes in the strand),
 *               counting the viewer's own like/rebyte.
 * Velocity    = (engagement + 1) / (ageHours + 2) ^ GRAVITY — fresh engagement
 *               outranks old totals; ties fall to the newer strand.
 */
const GRAVITY = 1.4;
const HOUR = 3_600_000;
/** Each extra pick from the same board scales a strand's score by this. */
const BOARD_REPEAT_DAMPING = 0.5;
export const TRENDING_LIMIT = 16;

export type RankedThread = { thread: Thread; engagement: number; velocity: number };

export function engagement(strandPosts: readonly Post[], reactions: Reactions) {
  let total = Math.max(0, strandPosts.length - 1);
  for (const post of strandPosts) {
    total += post.likes + (reactions.liked.includes(post.id) ? 1 : 0);
    total += post.rebytes + (reactions.rebyted.includes(post.id) ? 1 : 0);
  }
  return total;
}

export function threadVelocity(score: number, createdAt: string, now = Date.now()) {
  const at = Date.parse(createdAt);
  const hours = Number.isFinite(at) ? Math.max(0, (now - at) / HOUR) : 24;
  return (score + 1) / Math.pow(hours + 2, GRAVITY);
}

function postsByThread(posts: readonly Post[]) {
  const map = new Map<string, Post[]>();
  for (const post of posts) {
    const list = map.get(post.threadId);
    if (list) list.push(post);
    else map.set(post.threadId, [post]);
  }
  return map;
}

/** Threads sorted by engagement velocity, highest first. */
export function rankThreads(
  threads: readonly Thread[],
  posts: readonly Post[],
  reactions: Reactions,
  now = Date.now(),
): RankedThread[] {
  const grouped = postsByThread(posts);
  return threads
    .map((thread) => {
      const score = engagement(grouped.get(thread.id) ?? [], reactions);
      return { thread, engagement: score, velocity: threadVelocity(score, thread.createdAt, now) };
    })
    .sort((a, b) => b.velocity - a.velocity || b.thread.createdAt.localeCompare(a.thread.createdAt));
}

/**
 * Up to `limit` top strands by velocity, spread across boards: every strand
 * already picked from a board halves the next one's score from that board.
 */
export function trendingStrands(
  threads: readonly Thread[],
  posts: readonly Post[],
  reactions: Reactions,
  limit = TRENDING_LIMIT,
  now = Date.now(),
): Thread[] {
  const pool = rankThreads(
    threads.filter((thread) => !thread.parentId),
    posts,
    reactions,
    now,
  );
  const picked: Thread[] = [];
  const perBoard = new Map<BoardId, number>();
  while (picked.length < limit && pool.length) {
    let bestIndex = 0;
    let bestScore = -1;
    for (let index = 0; index < pool.length; index += 1) {
      const item = pool[index];
      const score = item.velocity * Math.pow(BOARD_REPEAT_DAMPING, perBoard.get(item.thread.boardId) ?? 0);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    }
    const [chosen] = pool.splice(bestIndex, 1);
    picked.push(chosen.thread);
    perBoard.set(chosen.thread.boardId, (perBoard.get(chosen.thread.boardId) ?? 0) + 1);
  }
  return picked;
}

/** The #1 strand by velocity on each populated board, hottest board first. */
export function boardLeaders(
  threads: readonly Thread[],
  posts: readonly Post[],
  reactions: Reactions,
  hasPoster: (thread: Thread) => boolean = () => true,
  now = Date.now(),
): Thread[] {
  const ranked = rankThreads(
    threads.filter((thread) => !thread.parentId),
    posts,
    reactions,
    now,
  );
  const leaders = new Map<BoardId, RankedThread>();
  const fallback = new Map<BoardId, RankedThread>();
  for (const item of ranked) {
    const board = item.thread.boardId;
    if (!fallback.has(board)) fallback.set(board, item);
    if (!leaders.has(board) && hasPoster(item.thread)) leaders.set(board, item);
  }
  for (const [board, item] of fallback) if (!leaders.has(board)) leaders.set(board, item);
  return [...leaders.values()].sort((a, b) => b.velocity - a.velocity).map((item) => item.thread);
}

/**
 * Home feed tuning: strands from the viewer's boards come first, interleaved
 * round-robin across those boards (each round ordered by rank) so no single
 * board floods the top, with one trending strand from another board every
 * `discoveryEvery` picks to keep it fresh. Everything else follows in rank order.
 * `ranked` must already be sorted; relative order inside each board is kept.
 */
export function tuneForInterests(ranked: readonly Thread[], interests: readonly BoardId[], discoveryEvery = 4): Thread[] {
  if (!interests.length) return ranked.slice();
  const chosen = new Set(interests);
  const position = new Map(ranked.map((thread, index) => [thread.id, index]));
  const buckets = new Map<BoardId, Thread[]>();
  const others: Thread[] = [];
  for (const thread of ranked) {
    if (!chosen.has(thread.boardId)) {
      others.push(thread);
      continue;
    }
    const bucket = buckets.get(thread.boardId);
    if (bucket) bucket.push(thread);
    else buckets.set(thread.boardId, [thread]);
  }
  const out: Thread[] = [];
  let sinceDiscovery = 0;
  let otherIndex = 0;
  for (;;) {
    const heads = [...buckets.values()].filter((bucket) => bucket.length).map((bucket) => bucket.shift() as Thread);
    if (!heads.length) break;
    heads.sort((a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0));
    for (const thread of heads) {
      out.push(thread);
      sinceDiscovery += 1;
      if (discoveryEvery > 0 && sinceDiscovery >= discoveryEvery && otherIndex < others.length) {
        out.push(others[otherIndex]);
        otherIndex += 1;
        sinceDiscovery = 0;
      }
    }
  }
  return out.concat(others.slice(otherIndex));
}
