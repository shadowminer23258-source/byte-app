import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { deleteClip, saveClip } from "@/lib/byte/clips";
import { getSession, likeRecord, repostRecord, signOut as clearAtSession, uploadVideoPost, type RemoteVideo } from "@/lib/byte/atproto";
import { AUTO_BANNER, parseBanner, type ExploreBanner } from "@/lib/byte/banner-schema";
import { fetchSharedBanner, publishBanner } from "@/lib/byte/banner";
import { classify } from "@/lib/byte/classify";
import { canModerate, hasOnboarded, markOnboarded, normalizeHandle, OWNER_HANDLE, rankOf, type ModRank, type StaffRole } from "@/lib/byte/ranks";
import {
  OFFLINE_POSTS,
  OFFLINE_THREADS,
  cleanHandle,
  isBoardId,
  isHeaderTone,
  isStatBlock,
  validHandle,
  type BoardId,
  type Filters,
  type HeaderTone,
  type Intent,
  type Post,
  type RingColor,
  type StatBlock,
  type Thread,
  type VideoSource,
} from "@/lib/byte/model";

const STORAGE_KEY = "byte.v1";
const AUTH_KEY = "byte_auth_session_v2";

export type Draft = {
  id: string;
  clipIds: string[];
  caption: string;
  boardId: BoardId;
  threadId?: string;
  createdAt: string;
};

export type { ExploreBanner };

/** Where the Explore banner currently comes from, and the last publish result. */
export type BannerStatus = {
  source: "shared" | "local";
  state: "idle" | "saving" | "saved" | "error";
  message: string;
};

type Saved = {
  handle: string;
  name: string;
  bio: string;
  pass: string;
  guest: boolean;
  wizardDone: boolean;
  setupDone: boolean;
  avatar: string;
  ring: RingColor;
  header: HeaderTone;
  blocks: StatBlock[];
  interests: BoardId[];
  following: string[];
  loops: Record<string, number>;
  drafts: Draft[];
  byteId: string;
  entered: boolean;
  threads: Thread[];
  posts: Post[];
  liked: string[];
  rebyted: string[];
  mod: boolean;
  verified: string[];
  banned: string[];
  kicked: Record<string, number>;
  banner: ExploreBanner;
  roles: Record<string, StaffRole>;
};

const EMPTY_SAVED: Saved = {
  handle: "",
  name: "",
  bio: "",
  pass: "",
  guest: false,
  wizardDone: false,
  setupDone: false,
  avatar: "",
  ring: "violet",
  header: "plain",
  blocks: ["loops", "followers", "following"],
  interests: [],
  following: [],
  loops: {},
  drafts: [],
  byteId: "",
  entered: false,
  threads: [],
  posts: [],
  liked: [],
  rebyted: [],
  mod: false,
  verified: [],
  banned: [],
  kicked: {},
  banner: { mode: "auto" },
  roles: {},
};

function normalizePost(post: Post & { sparks?: number }): Post {
  return {
    ...post,
    likes: typeof post.likes === "number" ? post.likes : (post.sparks ?? 0),
    rebytes: typeof post.rebytes === "number" ? post.rebytes : 0,
  };
}
function asIds(value: unknown) {
  return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
}

function asKicked(value: unknown) {
  if (!value || typeof value !== "object") return {};
  const kicked: Record<string, number> = {};
  for (const [key, until] of Object.entries(value as Record<string, unknown>)) {
    if (typeof until === "number" && until > Date.now()) kicked[key.toLowerCase()] = until;
  }
  return kicked;
}

function asRoles(value: unknown) {
  if (!value || typeof value !== "object") return {};
  const roles: Record<string, StaffRole> = {};
  for (const [key, role] of Object.entries(value as Record<string, unknown>)) {
    if (role === "head" || role === "mod") roles[normalizeHandle(key)] = role;
  }
  delete roles[OWNER_HANDLE];
  return roles;
}

function asBoards(value: unknown): BoardId[] {
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is BoardId => typeof id === "string" && isBoardId(id));
}

/** Onboarding / profile board picks, mirrored here for other readers. */
const SELECTED_BOARDS_KEY = "byte_selected_boards";
/** Most remote (Bluesky) strands kept on the phone; oldest unloved ones go first. */
const REMOTE_LIMIT = 600;

function readSelectedBoards(): BoardId[] {
  try {
    return asBoards(JSON.parse(localStorage.getItem(SELECTED_BOARDS_KEY) || "[]"));
  } catch {
    return [];
  }
}

function boardForRemote(post: Post, topic?: BoardId) {
  return classify({ text: post.caption, alt: post.alt, tags: post.tags, hint: topic });
}

/** Re-run the classifier over stored Bluesky strands (fixes old mis-sorts). */
function reclassifyRemote(threads: Thread[], posts: Post[]): Thread[] {
  const byId = new Map(posts.map((post) => [post.id, post]));
  return threads.map((thread) => {
    const opening = byId.get(thread.opId);
    if (!opening?.atUri) return thread;
    const boardId = boardForRemote(opening, thread.topic);
    return boardId === thread.boardId ? thread : { ...thread, boardId };
  });
}

/** Keep at most REMOTE_LIMIT Bluesky strands; never drop liked, rebyted or replied ones. */
function pruneRemote(threads: Thread[], posts: Post[], keep: Set<string>) {
  const opening = new Map(posts.map((post) => [post.id, post]));
  const replied = new Set<string>();
  for (const post of posts) if (!post.atUri) replied.add(post.threadId);
  const remote = threads.filter((thread) => opening.get(thread.opId)?.atUri && !replied.has(thread.id) && !keep.has(thread.opId));
  if (remote.length <= REMOTE_LIMIT) return { threads, posts };
  const drop = new Set(
    remote
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(REMOTE_LIMIT)
      .map((thread) => thread.id),
  );
  return { threads: threads.filter((thread) => !drop.has(thread.id)), posts: posts.filter((post) => !drop.has(post.threadId)) };
}

function asLoops(value: unknown) {
  if (!value || typeof value !== "object") return {};
  const loops: Record<string, number> = {};
  for (const [key, count] of Object.entries(value as Record<string, unknown>)) {
    if (typeof count === "number" && count > 0) loops[key] = Math.floor(count);
  }
  return loops;
}

function asDrafts(value: unknown): Draft[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const draft = item as Partial<Draft>;
    if (typeof draft.id !== "string" || !Array.isArray(draft.clipIds)) return [];
    const boardId = typeof draft.boardId === "string" && isBoardId(draft.boardId) ? draft.boardId : "cuts";
    return [
      {
        id: draft.id,
        clipIds: draft.clipIds.filter((id) => typeof id === "string"),
        caption: typeof draft.caption === "string" ? draft.caption : "",
        boardId,
        threadId: typeof draft.threadId === "string" ? draft.threadId : undefined,
        createdAt: typeof draft.createdAt === "string" ? draft.createdAt : new Date().toISOString(),
      },
    ];
  });
}

function makeByteId() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

function loadSaved(): Saved {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY_SAVED, interests: readSelectedBoards(), byteId: makeByteId() };
    const parsed = JSON.parse(raw) as Partial<Saved> & { sparked?: unknown };
    const posts = Array.isArray(parsed.posts) ? parsed.posts.map((post) => normalizePost(post as Post)) : [];
    return {
      handle: typeof parsed.handle === "string" ? parsed.handle : "",
      name: typeof parsed.name === "string" ? parsed.name : "",
      bio: typeof parsed.bio === "string" ? parsed.bio : "",
      pass: typeof parsed.pass === "string" ? parsed.pass : "",
      guest: Boolean(parsed.guest),
      wizardDone: Boolean(parsed.wizardDone || parsed.setupDone),
      setupDone: Boolean(parsed.setupDone),
      avatar: typeof parsed.avatar === "string" && parsed.avatar.startsWith("data:image/") ? parsed.avatar : "",
      ring: typeof parsed.ring === "string" && isHeaderTone(parsed.ring) ? parsed.ring : "violet",
      header: typeof parsed.header === "string" && isHeaderTone(parsed.header) ? parsed.header : "plain",
      blocks: Array.isArray(parsed.blocks)
        ? parsed.blocks.filter((item): item is StatBlock => typeof item === "string" && isStatBlock(item)).slice(0, 6)
        : ["loops", "followers", "following"],
      interests: asBoards(parsed.interests).length ? asBoards(parsed.interests) : readSelectedBoards(),
      following: asIds(parsed.following),
      loops: asLoops(parsed.loops),
      drafts: asDrafts(parsed.drafts),
      byteId: typeof parsed.byteId === "string" && parsed.byteId ? parsed.byteId : makeByteId(),
      entered: Boolean(parsed.entered),
      threads: Array.isArray(parsed.threads) ? reclassifyRemote(parsed.threads, posts) : [],
      posts,
      liked: asIds(parsed.liked ?? parsed.sparked),
      rebyted: asIds(parsed.rebyted),
      mod: Boolean(parsed.mod),
      verified: Array.isArray(parsed.verified) ? asIds(parsed.verified) : [],
      banned: asIds(parsed.banned),
      kicked: asKicked(parsed.kicked),
      banner: parseBanner(parsed.banner) ?? AUTO_BANNER,
      roles: asRoles(parsed.roles),
    };
  } catch {
    return { ...EMPTY_SAVED, byteId: makeByteId() };
  }
}

export type PublishInput = {
  mode: "thread" | "reply";
  threadId?: string;
  boardId?: BoardId;
  title?: string;
  caption: string;
  handle: string;
  source?: VideoSource;
  blob?: Blob;
  parentId?: string;
  fromPostId?: string;
};

type ByteValue = {
  ready: boolean;
  entered: boolean;
  enter: () => void;
  handle: string;
  name: string;
  bio: string;
  setupDone: boolean;
  guest: boolean;
  wizardDone: boolean;
  avatar: string;
  ring: RingColor;
  header: HeaderTone;
  blocks: StatBlock[];
  interests: BoardId[];
  following: string[];
  loops: Record<string, number>;
  drafts: Draft[];
  byteId: string;
  setHandle: (value: string) => void;
  signUp: (value: string) => string;
  saveProfile: (displayName: string, bio: string) => string;
  continueGuest: () => void;
  createAccount: (input: { handle: string; name: string; pass: string; avatar: string; ring: RingColor }) => string;
  login: (handle: string, pass: string) => string;
  saveInterests: (ids: BoardId[]) => void;
  finishWizard: () => void;
  signedIn: boolean;
  onboarded: boolean;
  enterSession: (mode: "guest" | "local" | "at", handle?: string) => boolean;
  logOut: () => void;
  updateProfile: (input: {
    handle: string;
    name: string;
    bio: string;
    avatar: string;
    ring: RingColor;
    mod?: boolean;
    header?: HeaderTone;
    blocks?: StatBlock[];
  }) => string;
  toggleVerified: (author: string) => void;
  banUser: (author: string) => void;
  unbanUser: (author: string) => void;
  kickUser: (author: string) => void;
  modRemove: (postId: string) => void;
  /** Save the Explore banner; the owner's save is also published for every visitor. */
  setBanner: (banner: ExploreBanner) => Promise<void>;
  /** Re-read the shared banner from the server. */
  refreshBanner: () => Promise<void>;
  bannerStatus: BannerStatus;
  setRole: (author: string, role: "head" | "mod" | "user") => void;
  /** "failed" only after every live AT Protocol request errored; empty-but-ok stays "live". */
  setFeedState: (state: FeedState) => void;
  rank: ModRank;
  roles: Record<string, StaffRole>;
  banned: string[];
  banner: ExploreBanner;
  verified: string[];
  mod: boolean;
  toggleFollow: (author: string) => void;
  bumpLoop: (postId: string) => void;
  saveDraft: (draft: Draft) => void;
  removeDraft: (id: string) => void;
  threads: Thread[];
  posts: Post[];
  liked: string[];
  rebyted: string[];
  filters: Filters;
  setFilters: (patch: Partial<Filters>) => void;
  toggleLike: (postId: string) => void;
  toggleRebyte: (postId: string) => void;
  /** Add or refresh Bluesky videos; each is placed by the classifier. */
  addRemoteVideos: (videos: RemoteVideo[]) => void;
  intent: Intent | null;
  openComposer: (intent: Intent) => void;
  closeComposer: () => void;
  publish: (input: PublishInput) => Promise<string>;
  removePost: (postId: string) => void;
  profileEdit: boolean;
  setProfileEdit: (open: boolean) => void;
};

function hiddenAuthor(saved: Saved) {
  const banned = new Set(saved.banned.map((name) => name.toLowerCase()));
  return (author: string) => {
    const key = author.toLowerCase();
    if (banned.has(key)) return true;
    const until = saved.kicked[key];
    return typeof until === "number" && until > Date.now();
  };
}

const ByteContext = createContext<ByteValue | null>(null);

/** Live AT Protocol feed status; the offline accounts show only on "failed". */
export type FeedState = "loading" | "live" | "failed";

export function ByteProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<Saved>(EMPTY_SAVED);
  const [ready, setReady] = useState(false);
  const [filters, setFilterState] = useState<Filters>({ boardId: "all", sort: "hot", q: "" });
  const [intent, setIntent] = useState<Intent | null>(null);
  const [profileEdit, setProfileEdit] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [onboarded, setOnboarded] = useState(false);
  const [feedState, setFeedStateRaw] = useState<FeedState>("loading");
  // null = the shared banner service hasn't answered (or isn't reachable).
  const [sharedBanner, setSharedBanner] = useState<ExploreBanner | null>(null);
  const [bannerStatus, setBannerStatus] = useState<BannerStatus>({ source: "local", state: "idle", message: "" });

  useEffect(() => {
    const savedNow = loadSaved();
    const session = getSession();
    let authHandle = "";
    try {
      const parsed = JSON.parse(localStorage.getItem(AUTH_KEY) || "") as { handle?: string; mode?: string };
      authHandle = parsed.handle || (parsed.mode === "guest" ? "guest" : "");
    } catch {
      authHandle = "";
    }
    setSaved(savedNow);
    setSignedIn(Boolean(localStorage.getItem(AUTH_KEY)));
    setOnboarded(hasOnboarded(session?.handle || authHandle || savedNow.handle || "guest"));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  }, [saved, ready]);

  const threads = useMemo(() => {
    const hidden = hiddenAuthor(saved);
    const source = feedState === "failed" ? [...OFFLINE_THREADS, ...saved.threads] : saved.threads;
    const pool = feedState === "failed" ? [...OFFLINE_POSTS, ...saved.posts] : saved.posts;
    return source.filter((thread) => {
      const opening = pool.find((post) => post.id === thread.opId);
      return !opening || !hidden(opening.author);
    });
  }, [saved, feedState]);
  const posts = useMemo(() => {
    const hidden = hiddenAuthor(saved);
    const pool = feedState === "failed" ? [...OFFLINE_POSTS, ...saved.posts] : saved.posts;
    return pool.filter((post) => !hidden(post.author));
  }, [saved, feedState]);

  const setFilters = useCallback((patch: Partial<Filters>) => {
    setFilterState((current) => ({ ...current, ...patch }));
  }, []);

  const setHandle = useCallback((value: string) => {
    setSaved((current) => ({ ...current, handle: cleanHandle(value) }));
  }, []);

  const signUp = useCallback((value: string) => {
    const next = cleanHandle(value);
    if (!validHandle(next)) return "Use 2–18 letters, numbers, or dots.";
    setSaved((current) => ({
      ...current,
      handle: next,
      setupDone: current.handle === next ? current.setupDone : false,
    }));
    return "";
  }, []);

  const saveProfile = useCallback((displayName: string, bio: string) => {
    const name = displayName.trim().slice(0, 32);
    if (name.length < 1) return "Add a display name.";
    setSaved((current) => ({
      ...current,
      name,
      bio: bio.trim().slice(0, 80),
      setupDone: true,
    }));
    return "";
  }, []);

  const savedRef = useRef(saved);
  savedRef.current = saved;

  const continueGuest = useCallback(() => {
    localStorage.setItem(AUTH_KEY, JSON.stringify({ mode: "guest" }));
    setSignedIn(true);
    setSaved((current) => ({
      ...current,
      guest: true,
      wizardDone: false,
      entered: true,
      handle: current.handle || "guest",
      name: current.name || "Guest",
    }));
  }, []);

  const createAccount = useCallback(
    (input: { handle: string; name: string; pass: string; avatar: string; ring: RingColor }) => {
      const handle = cleanHandle(input.handle);
      if (!validHandle(handle)) return "Use 2–18 letters, numbers, or dots.";
      const name = input.name.trim().slice(0, 32);
      if (name.length < 1) return "Add a display name.";
      if (input.pass.trim().length < 4) return "Use at least 4 characters. It stays on this phone.";
      setSaved((current) => ({
        ...current,
        handle,
        name,
        pass: input.pass.trim(),
        avatar: input.avatar.startsWith("data:image/") ? input.avatar.slice(0, 180000) : "",
        ring: input.ring,
        guest: false,
      }));
      return "";
    },
    [],
  );

  const login = useCallback((handleValue: string, pass: string) => {
    const handle = cleanHandle(handleValue);
    const current = savedRef.current;
    if (!current.pass || current.handle !== handle || current.pass !== pass.trim()) {
      return "No account on this phone matches that.";
    }
    setSaved((item) => ({ ...item, guest: false, entered: true, wizardDone: true }));
    return "";
  }, []);

  const saveInterests = useCallback((ids: BoardId[]) => {
    const next = [...new Set(ids)].filter(isBoardId).slice(0, 16);
    try {
      localStorage.setItem(SELECTED_BOARDS_KEY, JSON.stringify(next));
    } catch {
      /* storage full — the in-memory picks still re-tune the feed */
    }
    setSaved((current) => ({ ...current, interests: next }));
  }, []);

  const finishWizard = useCallback(() => {
    const current = savedRef.current;
    const handle = getSession()?.handle || current.handle || "guest";
    markOnboarded(handle);
    setOnboarded(true);
    setSaved((item) => ({ ...item, wizardDone: true, setupDone: true, entered: true, guest: item.guest }));
  }, []);

  const enterSession = useCallback((mode: "guest" | "local" | "at", handle?: string) => {
    const name = normalizeHandle(handle || getSession()?.handle || (mode === "guest" ? "guest" : savedRef.current.handle) || "guest");
    localStorage.setItem(AUTH_KEY, JSON.stringify({ mode, handle: name }));
    setSignedIn(true);
    const done = hasOnboarded(name);
    setOnboarded(done);
    setSaved((current) => ({
      ...current,
      guest: mode === "guest",
      entered: true,
      handle: mode === "guest" ? current.handle || "guest" : current.handle || name,
    }));
    return done;
  }, []);

  const logOut = useCallback(() => {
    localStorage.removeItem(AUTH_KEY);
    clearAtSession();
    setSignedIn(false);
    setOnboarded(false);
    setSaved((current) => ({ ...current, guest: false, entered: false }));
  }, []);

  const updateProfile = useCallback(
    (input: {
      handle: string;
      name: string;
      bio: string;
      avatar: string;
      ring: RingColor;
      mod?: boolean;
      header?: HeaderTone;
      blocks?: StatBlock[];
    }) => {
      const handle = cleanHandle(input.handle);
      if (!validHandle(handle)) return "Use 2–18 letters, numbers, or dots.";
      const name = input.name.trim().slice(0, 32);
      if (name.length < 1) return "Add a display name.";
      setSaved((current) => ({
        ...current,
        handle,
        name,
        bio: input.bio.trim().slice(0, 80),
        avatar: input.avatar.startsWith("data:image/") ? input.avatar.slice(0, 180000) : "",
        ring: input.ring,
        header: input.header ?? current.header,
        blocks: input.blocks ?? current.blocks,
        mod: input.mod ?? current.mod,
        setupDone: true,
      }));
      return "";
    },
    [],
  );

  const toggleVerified = useCallback((author: string) => {
    const name = author.trim();
    if (!name) return;
    setSaved((current) => {
      const staff = (getSession()?.handle || current.handle).replace(/^@/, "").toLowerCase() === "shadowminer.bsky.social";
      if (!staff) return current;
      const verified = current.verified.includes(name)
        ? current.verified.filter((item) => item !== name)
        : [...current.verified, name];
      return { ...current, verified };
    });
  }, []);

  const viewerRank = useCallback((current: Saved) => {
    return rankOf(getSession()?.handle || current.handle, current.roles);
  }, []);

  const banUser = useCallback((author: string) => {
    const key = normalizeHandle(author);
    setSaved((current) => {
      if (!canModerate(viewerRank(current), rankOf(key, current.roles))) return current;
      return { ...current, banned: current.banned.some((name) => name.toLowerCase() === key) ? current.banned : [...current.banned, key] };
    });
  }, [viewerRank]);

  const unbanUser = useCallback((author: string) => {
    const key = normalizeHandle(author);
    setSaved((current) => {
      if (viewerRank(current) === "user") return current;
      return { ...current, banned: current.banned.filter((name) => name.toLowerCase() !== key) };
    });
  }, [viewerRank]);

  const kickUser = useCallback((author: string) => {
    const key = normalizeHandle(author);
    setSaved((current) => {
      if (!canModerate(viewerRank(current), rankOf(key, current.roles))) return current;
      return { ...current, kicked: { ...current.kicked, [key]: Date.now() + 1000 * 60 * 60 * 24 } };
    });
  }, [viewerRank]);

  const setRole = useCallback((author: string, role: "head" | "mod" | "user") => {
    const key = normalizeHandle(author);
    if (!key || key === OWNER_HANDLE) return;
    setSaved((current) => {
      const actor = viewerRank(current);
      const target = rankOf(key, current.roles);
      const allowed = actor === "owner" || (actor === "head" && target !== "head" && target !== "owner" && role !== "head");
      if (!allowed) return current;
      const roles = { ...current.roles };
      if (role === "user") delete roles[key];
      else roles[key] = role;
      return { ...current, roles };
    });
  }, [viewerRank]);

  // Once live posts loaded, a later failed refresh must not swap them for the
  // offline accounts.
  const setFeedState = useCallback((state: FeedState) => {
    setFeedStateRaw((current) => (state === "failed" && current === "live" ? current : state));
  }, []);

  const modRemove = useCallback((postId: string) => {
    setSaved((current) => {
      const post = current.posts.find((item) => item.id === postId);
      if (!post) return current;
      if (!canModerate(rankOf(getSession()?.handle || current.handle, current.roles), rankOf(post.author, current.roles))) return current;
      const thread = current.threads.find((item) => item.opId === postId);
      if (thread) {
        return {
          ...current,
          threads: current.threads.filter((item) => item.id !== thread.id && item.parentId !== thread.id),
          posts: current.posts.filter((item) => item.threadId !== thread.id && item.id !== postId),
        };
      }
      return { ...current, posts: current.posts.filter((item) => item.id !== postId) };
    });
  }, []);

  const toggleFollow = useCallback((author: string) => {
    const name = author.trim();
    if (!name) return;
    setSaved((current) => {
      const following = current.following.includes(name)
        ? current.following.filter((item) => item !== name)
        : [...current.following, name];
      return { ...current, following };
    });
  }, []);

  const bumpLoop = useCallback((postId: string) => {
    setSaved((current) => ({
      ...current,
      loops: { ...current.loops, [postId]: (current.loops[postId] ?? 0) + 1 },
    }));
  }, []);

  const saveDraft = useCallback((draft: Draft) => {
    setSaved((current) => ({
      ...current,
      drafts: [draft, ...current.drafts.filter((item) => item.id !== draft.id)].slice(0, 8),
    }));
  }, []);

  const removeDraft = useCallback((id: string) => {
    setSaved((current) => ({ ...current, drafts: current.drafts.filter((item) => item.id !== id) }));
  }, []);

  const enter = useCallback(() => {
    setSaved((current) => ({ ...current, entered: true }));
  }, []);

  const toggleLike = useCallback((postId: string) => {
    setSaved((current) => {
      const adding = !current.liked.includes(postId);
      const post = current.posts.find((item) => item.id === postId);
      const network = getSession();
      if (adding && network && post?.atUri && post.atCid) void likeRecord(network, post.atUri, post.atCid);
      const liked = adding ? [...current.liked, postId] : current.liked.filter((id) => id !== postId);
      return { ...current, liked };
    });
  }, []);

  const toggleRebyte = useCallback((postId: string) => {
    setSaved((current) => {
      const adding = !current.rebyted.includes(postId);
      const post = current.posts.find((item) => item.id === postId);
      const network = getSession();
      if (adding && network && post?.atUri && post.atCid) void repostRecord(network, post.atUri, post.atCid);
      const rebyted = adding ? [...current.rebyted, postId] : current.rebyted.filter((id) => id !== postId);
      return { ...current, rebyted };
    });
  }, []);

  const addRemoteVideos = useCallback((videos: RemoteVideo[]) => {
    if (!videos.length) return;
    setSaved((current) => {
      const byUri = new Map<string, Post>();
      for (const post of current.posts) if (post.atUri) byUri.set(post.atUri, post);
      const threadById = new Map(current.threads.map((thread) => [thread.id, thread]));
      const postEdits = new Map<string, Post>();
      const threadEdits = new Map<string, Thread>();
      const freshThreads: Thread[] = [];
      const freshPosts: Post[] = [];
      for (const video of videos) {
        const known = byUri.get(video.uri);
        if (known) {
          // Refresh counts / signals and re-place the strand if the board changed.
          const post: Post = {
            ...known,
            likes: video.likes,
            rebytes: video.reposts,
            alt: video.alt || known.alt,
            tags: video.tags?.length ? video.tags : known.tags,
          };
          if (post.likes !== known.likes || post.rebytes !== known.rebytes || post.alt !== known.alt || (post.tags ?? []).join() !== (known.tags ?? []).join()) {
            postEdits.set(known.id, post);
          }
          const thread = threadById.get(known.threadId);
          if (thread && thread.opId === known.id) {
            const topic = thread.topic ?? video.hint;
            const boardId = boardForRemote(post, topic);
            if (boardId !== thread.boardId || topic !== thread.topic) threadEdits.set(thread.id, { ...thread, boardId, topic });
          }
          continue;
        }
        const postId = `at-${video.cid}`;
        const threadId = `strand-${video.cid}`;
        const post: Post = {
          id: postId,
          threadId,
          author: video.author,
          caption: video.text,
          createdAt: video.createdAt,
          likes: video.likes,
          rebytes: video.reposts,
          source: { kind: "file", src: video.playlist, poster: video.thumb, seconds: 15 },
          atUri: video.uri,
          atCid: video.cid,
          alt: video.alt,
          tags: video.tags,
        };
        byUri.set(video.uri, post);
        freshPosts.push(post);
        freshThreads.push({
          id: threadId,
          boardId: boardForRemote(post, video.hint),
          title: (video.text || video.alt || video.displayName || "Video").replace(/\s+/g, " ").slice(0, 80),
          createdAt: video.createdAt,
          opId: postId,
          ...(video.hint ? { topic: video.hint } : {}),
        });
      }
      if (!freshPosts.length && !postEdits.size && !threadEdits.size) return current;
      const threads = [...freshThreads, ...current.threads.map((thread) => threadEdits.get(thread.id) ?? thread)];
      const posts = [...freshPosts, ...current.posts.map((post) => postEdits.get(post.id) ?? post)];
      const keep = new Set([...current.liked, ...current.rebyted]);
      return { ...current, ...pruneRemote(threads, posts, keep) };
    });
  }, []);

  const refreshBanner = useCallback(async () => {
    const shared = await fetchSharedBanner();
    if (!shared) {
      setBannerStatus((status) => ({ ...status, source: "local" }));
      return;
    }
    setSharedBanner(shared.banner);
    setBannerStatus((status) => ({ ...status, source: "shared" }));
    // A featured Bluesky video must exist as a strand on every visitor's phone.
    if (shared.banner.mode === "feature" && shared.banner.video) addRemoteVideos([shared.banner.video]);
  }, [addRemoteVideos]);

  useEffect(() => {
    void refreshBanner();
  }, [refreshBanner]);

  const setBanner = useCallback(async (banner: ExploreBanner) => {
    setSaved((current) => ({ ...current, banner }));
    if (!getSession()) {
      setBannerStatus({ source: "local", state: "saved", message: "Saved on this device. Sign in with Bluesky as the owner to publish it for everyone." });
      return;
    }
    setBannerStatus((status) => ({ ...status, state: "saving", message: "Publishing…" }));
    const result = await publishBanner(banner);
    if (result.ok) {
      setSharedBanner(banner);
      setBannerStatus({
        source: "shared",
        state: "saved",
        message: banner.mode === "auto" ? "Reset to Auto-Trending for everyone." : "Live for every visitor.",
      });
      return;
    }
    // The service is unreachable (e.g. outside Netlify): fall back to this device.
    if (result.status === 0 || result.status === 404 || result.status === 503) setSharedBanner(null);
    setBannerStatus({ source: "local", state: "error", message: `${result.message} Saved on this device only.` });
  }, []);

  const publish = useCallback(async (input: PublishInput) => {
    const handle = cleanHandle(input.handle);
    if (!validHandle(handle)) throw new Error("Handle needs 2–18 letters, numbers, or dots.");
    const caption = input.caption.trim();
    if (caption.length > 280) throw new Error("Caption is too long.");

    let source = input.source;
    if (input.blob) {
      if (input.blob.size > 40 * 1024 * 1024) throw new Error("That clip is over 40 MB.");
      const clipId = crypto.randomUUID();
      await saveClip(clipId, input.blob);
      source = { kind: "clip", clipId, mime: input.blob.type || "video/webm" };
    }
    if (!source) throw new Error("Add a clip before posting.");

    let atUri = "";
    let atCid = "";
    const network = getSession();
    if (network && input.blob) {
      try {
        const uploaded = await uploadVideoPost(network, input.blob, caption || input.title || "Byte");
        atUri = uploaded.uri;
        atCid = uploaded.cid;
      } catch {
        atUri = "";
      }
    }

    const now = new Date().toISOString();
    if (input.mode === "thread") {
      const title = input.title?.trim() ?? "";
      if (title.length < 3) throw new Error("Title needs at least 3 characters.");
      if (!input.boardId) throw new Error("Pick a board.");
      const threadId = crypto.randomUUID();
      const postId = crypto.randomUUID();
      const thread: Thread = {
        id: threadId,
        boardId: input.boardId,
        title,
        createdAt: now,
        opId: postId,
        parentId: input.parentId,
        fromPostId: input.fromPostId,
      };
      const post: Post = {
        id: postId,
        threadId,
        author: handle,
        caption,
        createdAt: now,
        likes: 0,
        rebytes: 0,
        source,
        local: true,
        ...(atUri ? { atUri, atCid } : {}),
      };
      setSaved((current) => ({
        ...current,
        handle,
        threads: [thread, ...current.threads],
        posts: [post, ...current.posts],
      }));
      return threadId;
    }

    const thread = saved.threads.find((item) => item.id === input.threadId);
    if (!thread) throw new Error("That thread is gone.");
    const post: Post = {
      id: crypto.randomUUID(),
      threadId: thread.id,
      author: handle,
      caption,
      createdAt: now,
      likes: 0,
      rebytes: 0,
      source,
      local: true,
      ...(atUri ? { atUri, atCid } : {}),
    };
    setSaved((current) => ({
      ...current,
      handle,
      posts: [...current.posts, post],
    }));
    return thread.id;
  }, [saved.threads]);

  const removePost = useCallback((postId: string) => {
    setSaved((current) => {
      const post = current.posts.find((item) => item.id === postId);
      if (!post?.local) return current;
      if (post.source.kind === "clip") void deleteClip(post.source.clipId).catch(() => undefined);
      const thread = current.threads.find((item) => item.opId === postId);
      if (thread) {
        const clipIds = current.posts
          .filter((item) => item.threadId === thread.id && item.source.kind === "clip")
          .map((item) => (item.source.kind === "clip" ? item.source.clipId : ""));
        for (const clipId of clipIds) {
          if (clipId && clipId !== (post.source.kind === "clip" ? post.source.clipId : "")) {
            void deleteClip(clipId).catch(() => undefined);
          }
        }
        return {
          ...current,
          threads: current.threads.filter((item) => item.id !== thread.id),
          posts: current.posts.filter((item) => item.threadId !== thread.id),
          liked: current.liked.filter((id) => id !== postId),
          rebyted: current.rebyted.filter((id) => id !== postId),
        };
      }
      return {
        ...current,
        posts: current.posts.filter((item) => item.id !== postId),
        liked: current.liked.filter((id) => id !== postId),
        rebyted: current.rebyted.filter((id) => id !== postId),
      };
    });
  }, []);

  const closeComposer = useCallback(() => setIntent(null), []);
  const openComposer = useCallback((next: Intent) => setIntent(next), []);

  const value = useMemo<ByteValue>(
    () => ({
      ready,
      entered: saved.entered,
      enter,
      handle: saved.handle,
      name: saved.name,
      bio: saved.bio,
      setupDone: saved.setupDone,
      guest: saved.guest,
      wizardDone: saved.wizardDone,
      avatar: saved.avatar,
      ring: saved.ring,
      header: saved.header,
      blocks: saved.blocks,
      interests: saved.interests,
      following: saved.following,
      loops: saved.loops,
      drafts: saved.drafts,
      byteId: saved.byteId,
      setHandle,
      signUp,
      saveProfile,
      continueGuest,
      createAccount,
      login,
      saveInterests,
      finishWizard,
      signedIn,
      onboarded,
      enterSession,
      logOut,
      updateProfile,
      toggleFollow,
      bumpLoop,
      saveDraft,
      removeDraft,
      threads,
      posts,
      liked: saved.liked,
      rebyted: saved.rebyted,
      verified: saved.verified,
      banned: saved.banned,
      banner: sharedBanner ?? saved.banner,
      bannerStatus,
      refreshBanner,
      roles: saved.roles,
      rank: rankOf(getSession()?.handle || saved.handle, saved.roles),
      mod: rankOf(getSession()?.handle || saved.handle, saved.roles) !== "user",
      filters,
      setFilters,
      toggleLike,
      toggleRebyte,
      addRemoteVideos,
      intent,
      openComposer,
      closeComposer,
      publish,
      removePost,
      profileEdit,
      setProfileEdit,
      toggleVerified,
      banUser,
      unbanUser,
      kickUser,
      setBanner,
      setRole,
      setFeedState,
      modRemove,
    }),
    [
      ready,
      saved.entered,
      saved.handle,
      saved.name,
      saved.bio,
      saved.setupDone,
      saved.guest,
      saved.wizardDone,
      saved.avatar,
      saved.ring,
      saved.header,
      saved.blocks,
      saved.interests,
      saved.following,
      saved.loops,
      saved.drafts,
      saved.byteId,
      saved.liked,
      saved.rebyted,
      saved.mod,
      saved.verified,
      saved.banned,
      saved.banner,
      sharedBanner,
      bannerStatus,
      refreshBanner,
      saved.roles,
      enter,
      setHandle,
      signUp,
      saveProfile,
      continueGuest,
      createAccount,
      login,
      saveInterests,
      finishWizard,
      signedIn,
      onboarded,
      enterSession,
      logOut,
      updateProfile,
      toggleFollow,
      bumpLoop,
      saveDraft,
      removeDraft,
      threads,
      posts,
      filters,
      setFilters,
      toggleLike,
      toggleRebyte,
      addRemoteVideos,
      toggleVerified,
      banUser,
      unbanUser,
      kickUser,
      setBanner,
      setRole,
      setFeedState,
      modRemove,
      intent,
      openComposer,
      closeComposer,
      publish,
      removePost,
      profileEdit,
    ],
  );

  return <ByteContext.Provider value={value}>{children}</ByteContext.Provider>;
}

export function useByte() {
  const value = useContext(ByteContext);
  if (!value) throw new Error("Byte is not ready.");
  return value;
}
