import { useSyncExternalStore } from "react";
import { BOARD_QUERIES } from "./classify";
import type { BoardId } from "./model";

const KEY = "byte.at.session";

export type AtSession = {
  accessJwt: string;
  refreshJwt: string;
  did: string;
  handle: string;
  pds: string;
};

export type AtProfile = {
  did: string;
  handle: string;
  displayName: string;
  description: string;
  avatar: string;
  followersCount: number;
  followsCount: number;
  postsCount: number;
};

export type RemoteVideo = {
  uri: string;
  cid: string;
  author: string;
  displayName: string;
  avatar: string;
  text: string;
  playlist: string;
  thumb: string;
  likes: number;
  reposts: number;
  replies: number;
  createdAt: string;
  /** Video alt text — classification signal. */
  alt?: string;
  /** Hashtags from the record's `tags` and facets. */
  tags?: string[];
  /** The board whose search surfaced this video. */
  hint?: BoardId;
};

type VideoEmbed = { $type?: string; playlist?: string; thumbnail?: string; alt?: string };

type RawPost = {
  uri?: string;
  cid?: string;
  indexedAt?: string;
  likeCount?: number;
  repostCount?: number;
  replyCount?: number;
  author?: { handle?: string; displayName?: string; avatar?: string };
  record?: {
    text?: string;
    createdAt?: string;
    tags?: unknown[];
    facets?: { features?: { $type?: string; tag?: string }[] }[];
  };
  embed?: { $type?: string; playlist?: string; thumbnail?: string; alt?: string; media?: VideoEmbed };
};

function videoEmbed(embed: RawPost["embed"]) {
  if (!embed) return null;
  if (embed.playlist) return embed;
  if (embed.media?.playlist) return embed.media;
  return null;
}

function recordTags(record: RawPost["record"]) {
  const tags = new Set<string>();
  for (const tag of record?.tags ?? []) if (typeof tag === "string") tags.add(tag.toLowerCase());
  for (const facet of record?.facets ?? []) {
    for (const feature of facet.features ?? []) {
      if (feature.$type === "app.bsky.richtext.facet#tag" && typeof feature.tag === "string") tags.add(feature.tag.toLowerCase());
    }
  }
  return [...tags].slice(0, 12);
}

function readVideoPost(post: RawPost, hint?: BoardId): RemoteVideo | null {
  const video = videoEmbed(post.embed);
  if (!post.uri || !post.cid || !video?.playlist) return null;
  return {
    alt: video.alt ?? "",
    tags: recordTags(post.record),
    ...(hint ? { hint } : {}),
    uri: post.uri,
    cid: post.cid,
    author: post.author?.handle ?? "byte",
    displayName: post.author?.displayName ?? "",
    avatar: post.author?.avatar ?? "",
    text: post.record?.text ?? "",
    playlist: video.playlist,
    thumb: video.thumbnail ?? "",
    likes: Number(post.likeCount ?? 0),
    reposts: Number(post.repostCount ?? 0),
    replies: Number(post.replyCount ?? 0),
    createdAt: post.record?.createdAt || post.indexedAt || new Date().toISOString(),
  };
}

type Listener = () => void;

let session: AtSession | null = readSession();
let profile: AtProfile | null = null;
const listeners = new Set<Listener>();

function readSession(): AtSession | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AtSession;
    if (!parsed.accessJwt || !parsed.did || !parsed.pds) return null;
    return parsed;
  } catch {
    return null;
  }
}

function emit() {
  listeners.forEach((listener) => listener());
}

function saveSession(next: AtSession | null) {
  session = next;
  if (typeof localStorage !== "undefined") {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  }
  if (!next) profile = null;
  emit();
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSession() {
  return session;
}

export function useAt() {
  const current = useSyncExternalStore(subscribe, getSession, () => null);
  const face = useSyncExternalStore(subscribe, () => profile, () => null);
  return { session: current, profile: face, signIn, signUp, signOut };
}

async function xrpc(base: string, method: string, params?: Record<string, string>, body?: unknown, jwt?: string) {
  const url = new URL(`${base.replace(/\/$/, "")}/xrpc/${method}`);
  if (params) {
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  }
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(jwt ? { authorization: `Bearer ${jwt}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = (await response.json().catch(() => ({}))) as { message?: string; error?: string };
  if (!response.ok) throw new Error(json.message || json.error || "The network didn't accept that.");
  return json as Record<string, unknown>;
}

export async function resolvePds(handle: string) {
  const fallback = "https://bsky.social";
  try {
    const resolved = await xrpc(fallback, "com.atproto.identity.resolveHandle", { handle });
    const did = String(resolved.did ?? "");
    if (!did.startsWith("did:")) return fallback;
    const document = await fetch(`https://plc.directory/${encodeURIComponent(did)}`);
    if (!document.ok) return fallback;
    const doc = (await document.json()) as { service?: { id?: string; type?: string; serviceEndpoint?: string }[] };
    const service = doc.service?.find((item) => item.type === "AtprotoPersonalDataServer" || item.id?.endsWith("#atproto_pds"));
    return typeof service?.serviceEndpoint === "string" ? service.serviceEndpoint.replace(/\/$/, "") : fallback;
  } catch {
    return fallback;
  }
}

function asSession(json: Record<string, unknown>, pds: string): AtSession {
  return {
    accessJwt: String(json.accessJwt ?? ""),
    refreshJwt: String(json.refreshJwt ?? ""),
    did: String(json.did ?? ""),
    handle: String(json.handle ?? ""),
    pds,
  };
}

async function fetchProfile(current: AtSession): Promise<AtProfile> {
  const json = await xrpc("https://public.api.bsky.app", "app.bsky.actor.getProfile", { actor: current.did });
  return {
    did: String(json.did ?? current.did),
    handle: String(json.handle ?? current.handle),
    displayName: String(json.displayName ?? ""),
    description: String(json.description ?? ""),
    avatar: String(json.avatar ?? ""),
    followersCount: Number(json.followersCount ?? 0),
    followsCount: Number(json.followsCount ?? 0),
    postsCount: Number(json.postsCount ?? 0),
  };
}

async function remember(next: AtSession) {
  if (!next.accessJwt || !next.did) throw new Error("The session came back empty.");
  saveSession(next);
  try {
    profile = await fetchProfile(next);
  } catch {
    profile = null;
  }
  emit();
  return next;
}

export async function signIn(identifier: string, password: string) {
  const handle = identifier.trim().replace(/^@/, "");
  if (!handle || !password) throw new Error("Add your handle and app password.");
  const pds = await resolvePds(handle);
  const json = await xrpc(pds, "com.atproto.server.createSession", undefined, { identifier: handle, password });
  return remember(asSession(json, pds));
}

export function oldEnough(birthDate: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const born = new Date(year, month - 1, day);
  if (born.getFullYear() !== year || born.getMonth() !== month - 1 || born.getDate() !== day) return false;
  const now = new Date();
  let age = now.getFullYear() - year;
  const monthDelta = now.getMonth() - (month - 1);
  if (monthDelta < 0 || (monthDelta === 0 && now.getDate() < day)) age -= 1;
  return age >= 13;
}

export async function signUp(input: { handle: string; email: string; password: string; birthDate: string; pds?: string; inviteCode?: string }) {
  if (!oldEnough(input.birthDate)) throw new Error("You need to be 13 or older.");
  const handle = input.handle.trim().replace(/^@/, "");
  const pds = (input.pds?.trim() || "https://bsky.social").replace(/\/$/, "");
  const json = await xrpc(pds, "com.atproto.server.createAccount", undefined, {
    email: input.email.trim(),
    handle,
    password: input.password,
    ...(input.inviteCode?.trim() ? { inviteCode: input.inviteCode.trim() } : {}),
  });
  return remember(asSession(json, pds));
}

export function signOut() {
  saveSession(null);
}

export async function likeRecord(current: AtSession, uri: string, cid: string) {
  await xrpc(current.pds, "com.atproto.repo.createRecord", undefined, {
    repo: current.did,
    collection: "app.bsky.feed.like",
    record: {
      $type: "app.bsky.feed.like",
      subject: { uri, cid },
      createdAt: new Date().toISOString(),
    },
  }, current.accessJwt);
}

export async function repostRecord(current: AtSession, uri: string, cid: string) {
  await xrpc(current.pds, "com.atproto.repo.createRecord", undefined, {
    repo: current.did,
    collection: "app.bsky.feed.repost",
    record: {
      $type: "app.bsky.feed.repost",
      subject: { uri, cid },
      createdAt: new Date().toISOString(),
    },
  }, current.accessJwt);
}

export async function fetchThread(uri: string): Promise<RemoteVideo[]> {
  const json = await xrpc("https://public.api.bsky.app", "app.bsky.feed.getPostThread", { uri, depth: "2" });
  const thread = json.thread as { replies?: unknown[] } | undefined;
  const found: RemoteVideo[] = [];
  const walk = (replies: unknown[] | undefined) => {
    for (const item of replies ?? []) {
      const reply = item as { post?: RawPost; replies?: unknown[] };
      const video = reply.post ? readVideoPost(reply.post) : null;
      if (video) found.push(video);
      if (found.length >= 8) return;
      walk(reply.replies);
    }
  };
  walk(thread?.replies);
  return found;
}

const PUBLIC_VIDEO_FEEDS = [
  "at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/thevids",
  "at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/whats-hot",
];

export function videoMatches(video: RemoteVideo, query: string) {
  const words = query.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 2);
  if (!words.length) return true;
  const hay = `${video.text} ${video.displayName} ${video.author}`.toLowerCase();
  return words.some((word) => hay.includes(word));
}

const PUBLIC_APPVIEW = "https://public.api.bsky.app";
/** Bluesky's "Video" feed answers 401 to anonymous viewers, so it needs a session. */
const SIGNED_IN_ONLY_FEEDS = new Set([PUBLIC_VIDEO_FEEDS[0]]);
/** whats-hot carries only a few videos per page, so read a few pages. */
const PUBLIC_PAGES = 3;

async function feedPages(feed: string, pages: number, current: AtSession | null) {
  // Signed in: the user's PDS proxies app.bsky.* calls to the AppView with
  // their identity. Anonymous: the public AppView.
  const base = current ? current.pds : PUBLIC_APPVIEW;
  const rows: unknown[] = [];
  let cursor = "";
  for (let page = 0; page < pages; page += 1) {
    const json = await xrpc(
      base,
      "app.bsky.feed.getFeed",
      { feed, limit: "100", ...(cursor ? { cursor } : {}) },
      undefined,
      current?.accessJwt,
    );
    if (Array.isArray(json.feed)) rows.push(...json.feed);
    cursor = typeof json.cursor === "string" ? json.cursor : "";
    if (!cursor) break;
  }
  return rows;
}

let inflight: { at: number; promise: Promise<RemoteVideo[]> } | null = null;
const REUSE_MS = 60_000;

/**
 * Live video posts from Bluesky. Rejects only when every feed request failed
 * (network/CORS/HTTP error): that is the one case the caller may show the
 * offline accounts. A successful response with no videos resolves to `[]`.
 */
export function loadPublicVideos(): Promise<RemoteVideo[]> {
  if (inflight && Date.now() - inflight.at < REUSE_MS) return inflight.promise;
  const promise = fetchPublicVideos();
  inflight = { at: Date.now(), promise };
  promise.catch(() => {
    if (inflight?.promise === promise) inflight = null;
  });
  return promise;
}

async function fetchPublicVideos(): Promise<RemoteVideo[]> {
  const current = getSession();
  const jobs = PUBLIC_VIDEO_FEEDS.flatMap((feed) => {
    if (!SIGNED_IN_ONLY_FEEDS.has(feed)) return [feedPages(feed, PUBLIC_PAGES, null)];
    if (!current) return [];
    return [feedPages(feed, 1, current)];
  });
  const results = await Promise.allSettled(jobs);
  const failures = results.filter((result): result is PromiseRejectedResult => result.status === "rejected");
  if (failures.length === results.length) {
    throw failures[0]?.reason instanceof Error ? failures[0].reason : new Error("Bluesky is unreachable.");
  }
  for (const failure of failures) console.warn("[byte] a Bluesky feed failed:", failure.reason);

  const found: RemoteVideo[] = [];
  const seen = new Set<string>();
  for (const result of results) {
    if (result.status !== "fulfilled") continue;
    for (const row of result.value) {
      const post = (row as { post?: RawPost }).post;
      const video = post ? readVideoPost(post) : null;
      if (!video || seen.has(video.uri)) continue;
      seen.add(video.uri);
      found.push(video);
    }
  }
  return found;
}

export async function loadAuthorVideos(actor: string): Promise<RemoteVideo[]> {
  const json = await xrpc("https://public.api.bsky.app", "app.bsky.feed.getAuthorFeed", {
    actor,
    filter: "posts_with_video",
    limit: "30",
  });
  const rows = Array.isArray(json.feed) ? json.feed : [];
  const found: RemoteVideo[] = [];
  for (const row of rows) {
    const video = readVideoPost((row as { post?: RawPost }).post ?? {});
    if (video) found.push(video);
  }
  return found;
}

/**
 * Post search. Anonymous search works on api.bsky.app (public.api.bsky.app
 * answers 403). Signed in, the user's PDS proxies the search with their
 * identity first. Rejects only when every attempt failed.
 */
const SEARCH_APPVIEW = "https://api.bsky.app";

export async function searchVideos(
  query: string,
  options: { hint?: BoardId; limit?: number; sort?: "top" | "latest" } = {},
): Promise<RemoteVideo[]> {
  const current = getSession();
  const params = { q: query, limit: String(options.limit ?? 100), sort: options.sort ?? "top" };
  const attempts = [
    ...(current ? [() => xrpc(current.pds, "app.bsky.feed.searchPosts", params, undefined, current.accessJwt)] : []),
    () => xrpc(SEARCH_APPVIEW, "app.bsky.feed.searchPosts", params),
  ];
  let failure: unknown = null;
  for (const attempt of attempts) {
    try {
      const json = await attempt();
      const posts = Array.isArray(json.posts) ? json.posts : [];
      const found: RemoteVideo[] = [];
      for (const item of posts) {
        const video = readVideoPost(item as RawPost, options.hint);
        if (video) found.push(video);
      }
      return found;
    } catch (error) {
      failure = error;
    }
  }
  throw failure instanceof Error ? failure : new Error("Search is unreachable.");
}

const boardCache = new Map<string, { at: number; promise: Promise<RemoteVideo[]> }>();
const BOARD_TTL = 10 * 60_000;

const BLOCKED_LABELS = new Set([
  "porn",
  "sexual",
  "nudity",
  "nsfw",
  "graphic-media",
  "gore",
  "self-harm",
  "intolerant",
  "spam",
  "!hide",
  "!warn",
]);

const BLOCKED_KEYWORDS = [
  "#nsfw",
  "#porn",
  "#xxx",
  "#onlyfans",
  "#18plus",
  "#lewd",
  "#hentai",
  "onlyfans",
  "nsfw",
];

function isSafePost(post: any): boolean {
  const postLabels = post?.labels || [];
  const authorLabels = post?.author?.labels || [];
  const allLabels = [...postLabels, ...authorLabels];

  for (const label of allLabels) {
    const val = String(label?.val || "").toLowerCase();
    if (BLOCKED_LABELS.has(val)) return false;
  }

  const text = String(post?.record?.text || "").toLowerCase();
  if (BLOCKED_KEYWORDS.some((word) => text.includes(word))) {
    return false;
  }

  return true;
}


/**
 * Topic-specific videos for one Byte Board, from the board's search queries
 * (see BOARD_QUERIES). `deep` runs every query at full size — used when a
 * board is opened; the background sweep runs the first query only.
 * Rejects only when every query failed.
 */
export function loadBoardVideos(board: BoardId, deep = false): Promise<RemoteVideo[]> {
  const queries = BOARD_QUERIES[board];
  if (!queries.length) return Promise.resolve([]);
  const key = `${board}:${deep ? "deep" : "quick"}`;
  const cached = boardCache.get(key);
  if (cached && Date.now() - cached.at < BOARD_TTL) return cached.promise;
  const promise = Promise.allSettled(
    (deep ? queries : queries.slice(0, 1)).map((query) => searchVideos(query, { hint: board, limit: deep ? 100 : 60 })),
  ).then((results) => {
    const ok = results.filter((result): result is PromiseFulfilledResult<RemoteVideo[]> => result.status === "fulfilled");
    if (!ok.length) {
      const reason = (results[0] as PromiseRejectedResult | undefined)?.reason;
      throw reason instanceof Error ? reason : new Error("Bluesky search is unreachable.");
    }
    const seen = new Set<string>();
    return ok.flatMap((result) => result.value).filter((video) => !seen.has(video.uri) && Boolean(seen.add(video.uri)));
  });
  boardCache.set(key, { at: Date.now(), promise });
  promise.catch(() => {
    if (boardCache.get(key)?.promise === promise) boardCache.delete(key);
  });
  return promise;
}

/** Trade the refresh token for a new access token. Null if that fails. */
export async function refreshAtSession(): Promise<AtSession | null> {
  const current = session;
  if (!current?.refreshJwt) return null;
  try {
    const response = await fetch(`${current.pds.replace(/\/$/, "")}/xrpc/com.atproto.server.refreshSession`, {
      method: "POST",
      headers: { authorization: `Bearer ${current.refreshJwt}` },
    });
    if (!response.ok) return null;
    const next = asSession((await response.json()) as Record<string, unknown>, current.pds);
    if (!next.accessJwt || next.did !== current.did) return null;
    saveSession(next);
    return next;
  } catch {
    return null;
  }
}

export async function uploadVideoPost(current: AtSession, file: Blob, text: string) {
  const auth = await xrpc(current.pds, "com.atproto.server.getServiceAuth", undefined, {
    aud: "did:web:video.bsky.app",
    lxm: "app.bsky.video.uploadVideo",
  }, current.accessJwt);
  const token = String(auth.token ?? "");
  const uploaded = await fetch(`https://video.bsky.app/xrpc/app.bsky.video.uploadVideo?did=${encodeURIComponent(current.did)}&name=byte.mp4`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": file.type || "video/mp4",
      "content-length": String(file.size),
    },
    body: file,
  });
  const job = (await uploaded.json().catch(() => ({}))) as { jobId?: string; message?: string };
  if (!uploaded.ok || !job.jobId) throw new Error(job.message || "The video service didn't take that clip.");
  let blob: { ref: unknown; mimeType: string; size: number } | null = null;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    await new Promise((resolve) => window.setTimeout(resolve, 1000));
    const status = await fetch(`https://video.bsky.app/xrpc/app.bsky.video.getJobStatus?jobId=${encodeURIComponent(job.jobId)}`, {
      headers: { authorization: `Bearer ${token}` },
    });
    const body = (await status.json().catch(() => ({}))) as { jobStatus?: { blob?: { ref: unknown; mimeType: string; size: number }; state?: string } };
    if (body.jobStatus?.blob) {
      blob = body.jobStatus.blob;
      break;
    }
  }
  if (!blob) throw new Error("The clip is still processing on the network.");
  const created = await xrpc(current.pds, "com.atproto.repo.createRecord", undefined, {
    repo: current.did,
    collection: "app.bsky.feed.post",
    record: {
      $type: "app.bsky.feed.post",
      text: text.slice(0, 300),
      createdAt: new Date().toISOString(),
      embed: { $type: "app.bsky.embed.video", video: blob },
    },
  }, current.accessJwt);
  return { uri: String(created.uri ?? ""), cid: String(created.cid ?? "") };
}

if (typeof window !== "undefined" && session) {
  void fetchProfile(session)
    .then((next) => {
      profile = next;
      emit();
    })
    .catch(() => undefined);
}
