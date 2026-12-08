export const BOARDS = [
  { id: "gaming", name: "Gaming", line: "Runs, ranks, and the win." },
  { id: "cuts", name: "Loopable Stuff", line: "Clips that hold up on a second watch." },
  { id: "comedy", name: "Comedy", line: "Timing, and the joke." },
  { id: "skits", name: "Skits", line: "Short scenes played straight." },
  { id: "music", name: "Music", line: "Hooks, rooms, and the noise." },
  { id: "soundbytes", name: "Soundbytes", line: "One sound, looped clean." },
  { id: "movies", name: "Movies", line: "Scenes worth a second look." },
  { id: "tv", name: "TV", line: "Episodes, cuts, and the recap." },
  { id: "night", name: "Night", line: "Late clips and last light." },
  { id: "gear", name: "Tech", line: "Tools and the close shot." },
  { id: "ai", name: "AI", line: "Models, glitches, and the new trick." },
  { id: "art", name: "Art", line: "Hands, color, and the make." },
  { id: "loops", name: "Loops", line: "Motion you can watch twice." },
  { id: "field", name: "Field", line: "Outside. Weather and the long look." },
  { id: "sports", name: "Sports", line: "The play, not the broadcast." },
  { id: "food", name: "Food", line: "The bite and the pan." },
  { id: "cars", name: "Cars", line: "Engines, nights, and the road." },
  { id: "pets", name: "Pets", line: "The animal has the timing." },
  { id: "fashion", name: "Fashion", line: "Fits, walks, and the turn." },
  { id: "dance", name: "Dance", line: "Eight counts and the hit." },
  { id: "horror", name: "Horror", line: "Quiet, then the cut." },
  { id: "anime", name: "Anime", line: "Frames, opens, and the pose." },
  { id: "travel", name: "Travel", line: "A place, one take." },
  { id: "diy", name: "DIY", line: "Make it, then show the hand." },
  { id: "science", name: "Science", line: "The demo that lands." },
  { id: "nature", name: "Nature", line: "Weather, water, and the wild." },
  { id: "street", name: "Street", line: "The block and the pass." },
  { id: "asmr", name: "ASMR", line: "Close sound, almost nothing else." },
  { id: "fitness", name: "Fitness", line: "The set, not the speech." },
  { id: "memes", name: "Memes", line: "The format, done once." },
  { id: "photo", name: "Photo", line: "A still that moves a little." },
  { id: "stories", name: "Stories", line: "Someone talking, one breath." },
] as const;

export type BoardId = (typeof BOARDS)[number]["id"];

export const BOARD_PICKS: BoardId[] = BOARDS.map((board) => board.id);

export type StatBlock = "loops" | "followers" | "following" | "bytes" | "strands" | "rebytes";

export const HEADER_LOOKS = [
  { id: "plain", bg: "#0d0814" },
  { id: "violet", bg: "#4b12b0" },
  { id: "mint", bg: "#0c6e62" },
  { id: "pink", bg: "#9a1248" },
  { id: "night", bg: "#07040e" },
  { id: "plum", bg: "#2a0a4a" },
  { id: "grape", bg: "#5c1a9a" },
  { id: "orchid", bg: "#7a2ea8" },
  { id: "magenta", bg: "#a01868" },
  { id: "rose", bg: "#c43a6a" },
  { id: "blush", bg: "#8a3058" },
  { id: "wine", bg: "#4a1030" },
  { id: "teal", bg: "#0e4e58" },
  { id: "aqua", bg: "#146e78" },
  { id: "jade", bg: "#0f5a48" },
  { id: "pine", bg: "#1c5a38" },
  { id: "forest", bg: "#123828" },
  { id: "indigo", bg: "#241e78" },
  { id: "royal", bg: "#1a3a9a" },
  { id: "blue", bg: "#123e78" },
  { id: "cyan", bg: "#0e5a78" },
  { id: "gold", bg: "#6a4a10" },
  { id: "amber", bg: "#7a3a12" },
  { id: "copper", bg: "#8a3018" },
  { id: "red", bg: "#7a1428" },
  { id: "crimson", bg: "#5a1028" },
  { id: "mix-pg", bg: "#1a4a68" },
  { id: "mix-pk", bg: "#6a1860" },
  { id: "mix-gk", bg: "#3a4858" },
  { id: "ink", bg: "#241038" },
  { id: "dusk", bg: "#3a3448" },
  { id: "lagoon", bg: "#145058" },
  { id: "g-violet-pink", bg: "linear-gradient(135deg,#4b12b0,#9a1248)", wash: true },
  { id: "g-mint-violet", bg: "linear-gradient(135deg,#0c6e62,#4b12b0)", wash: true },
  { id: "g-pink-mint", bg: "linear-gradient(160deg,#9a1248,#0c6e62)", wash: true },
  { id: "g-night", bg: "linear-gradient(180deg,#3a1280,#07040e)", wash: true },
  { id: "g-blue-orchid", bg: "linear-gradient(135deg,#1a3a9a,#7a2ea8)", wash: true },
  { id: "g-gold-pink", bg: "linear-gradient(135deg,#6a4a10,#9a1248)", wash: true },
  { id: "g-tri", bg: "linear-gradient(120deg,#4b12b0 0%,#9a1248 52%,#0c6e62 100%)", wash: true },
  { id: "g-ocean", bg: "linear-gradient(135deg,#123e78,#0c6e62)", wash: true },
] as const;

export type HeaderTone = (typeof HEADER_LOOKS)[number]["id"];
export type RingColor = HeaderTone;

export function headerLook(id: string) {
  return HEADER_LOOKS.find((look) => look.id === id) ?? HEADER_LOOKS[0];
}

export const STAT_BLOCKS: StatBlock[] = ["loops", "followers", "following", "bytes", "strands", "rebytes"];

export function isHeaderTone(value: string): value is HeaderTone {
  return HEADER_LOOKS.some((look) => look.id === value);
}

export function isStatBlock(value: string): value is StatBlock {
  return (STAT_BLOCKS as string[]).includes(value);
}

export function isBoardId(value: string): value is BoardId {
  return BOARDS.some((board) => board.id === value);
}

export type FileSource = {
  kind: "file";
  src: string;
  poster: string;
  seconds: number;
};

export type ClipSource = {
  kind: "clip";
  clipId: string;
  mime: string;
};

export type RemoteSource = {
  kind: "remote";
  src: string;
};

export type EmbedSource = {
  kind: "embed";
  provider: "youtube" | "vimeo";
  id: string;
};

export type VideoSource = FileSource | ClipSource | RemoteSource | EmbedSource;

export type Post = {
  id: string;
  threadId: string;
  author: string;
  caption: string;
  createdAt: string;
  likes: number;
  rebytes: number;
  source: VideoSource;
  local?: boolean;
  atUri?: string;
  atCid?: string;
};

export type Thread = {
  id: string;
  boardId: BoardId;
  title: string;
  createdAt: string;
  opId: string;
  parentId?: string;
  fromPostId?: string;
};

export type Filters = {
  boardId: BoardId | "all";
  sort: "hot" | "new";
  q: string;
};

export type Intent =
  | { mode: "thread"; boardId?: BoardId }
  | { mode: "reply"; threadId: string }
  | { mode: "substrand"; threadId: string; postId: string; boardId: BoardId };

export const SEED_THREADS: Thread[] = [];

export const SEED_POSTS: Post[] = [];

const offline = (name: string, seconds: number): FileSource => ({
  kind: "file",
  src: `/clips/${name}.mp4`,
  poster: `/clips/${name}.jpg`,
  seconds,
});

export const OFFLINE_THREADS: Thread[] = [
  { id: "t-offline-404", boardId: "comedy", title: "Trying to load my life together on 1 bar of signal.", createdAt: "2026-12-08T00:00:00.000Z", opId: "p-offline-404" },
  { id: "t-offline-sam", boardId: "night", title: "POV: Walking into the back corner of the grocery store.", createdAt: "2026-12-08T00:01:00.000Z", opId: "p-offline-sam" },
  { id: "t-offline-bob", boardId: "gear", title: "My brain at 3 AM when the Wi-Fi drops.", createdAt: "2026-12-08T00:02:00.000Z", opId: "p-offline-bob" },
  { id: "t-offline-ollie", boardId: "gaming", title: "No internet? Good thing these loops stay right here.", createdAt: "2026-12-08T00:03:00.000Z", opId: "p-offline-ollie" },
];

export const OFFLINE_POSTS: Post[] = [
  { id: "p-offline-404", threadId: "t-offline-404", author: "page.notfound", caption: "Trying to load my life together on 1 bar of signal.", createdAt: "2026-12-08T00:00:00.000Z", likes: 404, rebytes: 4, source: offline("offline-404", 8) },
  { id: "p-offline-sam", threadId: "t-offline-sam", author: "zero.bars", caption: "POV: Walking into the back corner of the grocery store.", createdAt: "2026-12-08T00:01:00.000Z", likes: 12, rebytes: 1, source: offline("offline-sam", 8) },
  { id: "p-offline-bob", threadId: "t-offline-bob", author: "spinning.wheel", caption: "My brain at 3 AM when the Wi-Fi drops.", createdAt: "2026-12-08T00:02:00.000Z", likes: 99, rebytes: 3, source: offline("offline-bob", 8) },
  { id: "p-offline-ollie", threadId: "t-offline-ollie", author: "dino.runner", caption: "No internet? Good thing these loops stay right here.", createdAt: "2026-12-08T00:03:00.000Z", likes: 32, rebytes: 2, source: offline("offline-ollie", 8) },
];

export const OFFLINE_FACES: Record<string, { name: string; bio: string }> = {
  "page.notfound": { name: "404 Not Found", bio: "Currently lost in the void. Refreshing since 1999." },
  "zero.bars": { name: "No Signal Sam", bio: "Holding my phone toward the ceiling fan for better reception." },
  "spinning.wheel": { name: "Buffering Bob", bio: "99% loaded... please wait..." },
  "dino.runner": { name: "Offline Ollie", bio: "Professional Chrome dinosaur jumper." },
};

export function boardById(id: string) {
  return BOARDS.find((board) => board.id === id);
}

const BOARD_WORDS: Record<BoardId, string[]> = {
  gaming: ["gaming", "gameplay", "xbox", "playstation", "nintendo"],
  cuts: ["arcade", "loopable"],
  comedy: ["comedy", "funny", "joke"],
  skits: ["skit"],
  music: ["music", "song"],
  soundbytes: ["soundbyte", "sound"],
  movies: ["movie", "film"],
  tv: ["television", "episode"],
  night: ["night", "midnight"],
  gear: ["tech", "gadget"],
  ai: ["ai", "gpt"],
  art: ["art", "drawing", "painting"],
  loops: ["loop"],
  field: ["field", "outdoor"],
  sports: ["sports", "goal", "match"],
  food: ["food", "recipe", "cooking"],
  cars: ["car", "cars", "engine"],
  pets: ["pet", "dog", "cat"],
  fashion: ["fashion", "outfit"],
  dance: ["dance", "dancing"],
  horror: ["horror", "scary"],
  anime: ["anime", "manga"],
  travel: ["travel", "trip"],
  diy: ["diy", "build"],
  science: ["science", "experiment"],
  nature: ["nature", "wildlife"],
  street: ["street"],
  asmr: ["asmr"],
  fitness: ["fitness", "workout"],
  memes: ["meme"],
  photo: ["photo", "photography"],
  stories: ["story", "stories"],
};

export function boardForText(text: string): BoardId {
  const hay = text.toLowerCase();
  for (const board of BOARDS) {
    if (BOARD_WORDS[board.id].some((word) => hay.includes(word))) return board.id;
  }
  return "cuts";
}

export type Reactions = {
  liked: readonly string[];
  rebyted: readonly string[];
};

export function likeCount(post: Post, liked: readonly string[]) {
  return post.likes + (liked.includes(post.id) ? 1 : 0);
}

export function rebyteCount(post: Post, rebyted: readonly string[]) {
  return post.rebytes + (rebyted.includes(post.id) ? 1 : 0);
}

export function postsInThread(posts: readonly Post[], threadId: string) {
  return posts
    .filter((post) => post.threadId === threadId)
    .slice()
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function openingPost(thread: Thread, posts: readonly Post[]) {
  return (
    posts.find((post) => post.id === thread.opId) ??
    posts.find((post) => post.threadId === thread.id)
  );
}

export function replyCount(thread: Thread, posts: readonly Post[]) {
  return Math.max(0, posts.filter((post) => post.threadId === thread.id).length - 1);
}

export function threadHeat(thread: Thread, posts: readonly Post[], reactions: Reactions) {
  const related = posts.filter((post) => post.threadId === thread.id);
  const likes = related.reduce((sum, post) => sum + likeCount(post, reactions.liked), 0);
  const rebytes = related.reduce((sum, post) => sum + rebyteCount(post, reactions.rebyted), 0);
  return likes + rebytes * 2 + Math.max(0, related.length - 1) * 6;
}

export function selectThreads(
  threads: readonly Thread[],
  posts: readonly Post[],
  filters: Filters,
  reactions: Reactions,
) {
  const q = filters.q.trim().toLowerCase();
  let list = threads.filter(
    (thread) => !thread.parentId && (filters.boardId === "all" || thread.boardId === filters.boardId),
  );
  if (q) {
    list = list.filter((thread) => {
      const board = boardById(thread.boardId)?.name ?? "";
      const related = posts.filter((post) => post.threadId === thread.id);
      const blob = [thread.title, board, ...related.flatMap((post) => [post.author, post.caption])]
        .join(" ")
        .toLowerCase();
      return blob.includes(q);
    });
  }
  const sorted = list.slice();
  if (filters.sort === "new") {
    sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } else {
    sorted.sort(
      (a, b) =>
        threadHeat(b, posts, reactions) - threadHeat(a, posts, reactions) ||
        b.createdAt.localeCompare(a.createdAt),
    );
  }
  return sorted;
}

export function formatWhen(iso: string, now = Date.now()) {
  const delta = Math.max(0, now - new Date(iso).getTime());
  const minutes = Math.floor(delta / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function formatSeconds(total: number) {
  const seconds = Math.max(0, Math.round(total));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}

export function replyLabel(count: number) {
  if (count === 0) return "No replies";
  if (count === 1) return "1 reply";
  return `${count} replies`;
}

const HANDLE = /^[a-z0-9._]{2,18}$/;

export function cleanHandle(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

export function validHandle(value: string) {
  return HANDLE.test(cleanHandle(value));
}

export function parseVideoLink(raw: string): RemoteSource | EmbedSource | null {
  const text = raw.trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^www\./, "");

  if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
    const watch = url.searchParams.get("v");
    if (watch && /^[\w-]{11}$/.test(watch)) {
      return { kind: "embed", provider: "youtube", id: watch };
    }
    const parts = url.pathname.split("/").filter(Boolean);
    if ((parts[0] === "shorts" || parts[0] === "embed") && parts[1] && /^[\w-]{11}$/.test(parts[1])) {
      return { kind: "embed", provider: "youtube", id: parts[1] };
    }
  }
  if (host === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0];
    if (id && /^[\w-]{11}$/.test(id)) return { kind: "embed", provider: "youtube", id };
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = url.pathname.split("/").filter(Boolean).find((part) => /^\d+$/.test(part));
    if (id) return { kind: "embed", provider: "vimeo", id };
  }
  return { kind: "remote", src: url.toString() };
}

export function youtubePoster(id: string) {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export function sourcePoster(source: VideoSource) {
  if (source.kind === "file") return source.poster;
  if (source.kind === "embed" && source.provider === "youtube") return youtubePoster(source.id);
  return null;
}

export const MAX_UPLOAD_BYTES = 40 * 1024 * 1024;
export const MAX_RECORD_SECONDS = 32;
export const LOOP_LIMIT_SECONDS = 32;
