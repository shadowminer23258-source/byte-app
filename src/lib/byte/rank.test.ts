import { test } from "node:test";
import assert from "node:assert/strict";
import type { BoardId, Post, Thread } from "./model.ts";
import { boardLeaders, rankThreads, trendingStrands, tuneForInterests } from "./rank.ts";

const NOW = Date.parse("2026-12-08T12:00:00.000Z");
const none = { liked: [], rebyted: [] };

function strand(id: string, boardId: BoardId, likes: number, hoursAgo = 1): { thread: Thread; post: Post } {
  const createdAt = new Date(NOW - hoursAgo * 3_600_000).toISOString();
  return {
    thread: { id, boardId, title: id, createdAt, opId: `p-${id}` },
    post: { id: `p-${id}`, threadId: id, author: "a", caption: id, createdAt, likes, rebytes: 0, source: { kind: "remote", src: "" } },
  };
}

function build(items: ReturnType<typeof strand>[]) {
  return { threads: items.map((item) => item.thread), posts: items.map((item) => item.post) };
}

test("velocity favors fresh engagement over old totals", () => {
  const { threads, posts } = build([strand("old", "music", 1000, 24 * 10), strand("new", "music", 200, 1)]);
  assert.equal(rankThreads(threads, posts, none, NOW)[0].thread.id, "new");
});

test("video replies count toward engagement", () => {
  const a = strand("a", "music", 10);
  const b = strand("b", "music", 10);
  const replies: Post[] = [1, 2, 3].map((n) => ({ ...b.post, id: `r${n}`, likes: 0 }));
  const ranked = rankThreads([a.thread, b.thread], [a.post, b.post, ...replies], none, NOW);
  assert.equal(ranked[0].thread.id, "b");
});

test("trending caps at 16 and spreads across boards", () => {
  const items = [
    ...Array.from({ length: 20 }, (_, n) => strand(`g${n}`, "gaming", 1000 - n)),
    ...Array.from({ length: 10 }, (_, n) => strand(`p${n}`, "pets", 300 - n)),
  ];
  const { threads, posts } = build(items);
  const top = trendingStrands(threads, posts, none, 16, NOW);
  assert.equal(top.length, 16);
  assert.equal(top[0].id, "g0");
  assert.ok(top.filter((thread) => thread.boardId === "pets").length >= 4);
  assert.ok(top.slice(0, 3).some((thread) => thread.boardId === "pets"));
});

test("board leaders: one per populated board", () => {
  const { threads, posts } = build([strand("a", "gaming", 5), strand("b", "gaming", 50), strand("c", "pets", 10)]);
  const leaders = boardLeaders(threads, posts, none, () => true, NOW);
  assert.deepEqual(leaders.map((thread) => thread.id), ["b", "c"]);
});

test("interests come first, interleaved, with discovery slots", () => {
  const items = [
    strand("o1", "sports", 9000),
    strand("g1", "gaming", 500),
    strand("g2", "gaming", 400),
    strand("g3", "gaming", 300),
    strand("f1", "food", 50),
    strand("f2", "food", 40),
    strand("o2", "sports", 10),
  ];
  const { threads, posts } = build(items);
  const ranked = rankThreads(threads, posts, none, NOW).map((item) => item.thread);
  const tuned = tuneForInterests(ranked, ["food", "gaming"], 4).map((thread) => thread.id);
  assert.deepEqual(tuned, ["g1", "f1", "g2", "f2", "o1", "g3", "o2"]);
  assert.deepEqual(tuneForInterests(ranked, []).map((thread) => thread.id), ranked.map((thread) => thread.id));
});
