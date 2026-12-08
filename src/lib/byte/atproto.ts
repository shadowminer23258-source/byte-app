import { useSyncExternalStore } from "react";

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
};

type VideoEmbed = { $type?: string; playlist?: string; thumbnail?: string };

type RawPost = {
  uri?: string;
  cid?: string;
  indexedAt?: string;
  likeCount?: number;
  repostCount?: number;
  replyCount?: number;
  author?: { handle?: string; displayName?: string; avatar?: string };
  record?: { text?: string; createdAt?: string };
  embed?: { $type?: string; playlist?: string; thumbnail?: string; media?: VideoEmbed };
};

function videoEmbed(embed: RawPost["embed"]) {
  if (!embed) return null;
  if (embed.playlist) return embed;
  if (embed.media?.playlist) return embed.media;
  return null;
}

function readVideoPost(post: RawPost): RemoteVideo | null {
  const video = videoEmbed(post.embed);
  if (!post.uri || !post.cid || !video?.playlist) return null;
  return {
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

export async function loadPublicVideos(): Promise<RemoteVideo[]> {
  const found: RemoteVideo[] = [];
  const seen = new Set<string>();
  for (const feed of PUBLIC_VIDEO_FEEDS) {
    const json = await xrpc("https://public.api.bsky.app", "app.bsky.feed.getFeed", { feed, limit: "50" });
    const rows = Array.isArray(json.feed) ? json.feed : [];
    for (const row of rows) {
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

export async function searchVideos(query: string, jwt?: string): Promise<RemoteVideo[]> {
  const bases = jwt ? ["https://bsky.social", "https://public.api.bsky.app"] : [];
  for (const base of bases) {
    try {
      const json = await xrpc(base, "app.bsky.feed.searchPosts", { q: query, limit: "40" }, undefined, jwt);
      const posts = Array.isArray(json.posts) ? json.posts : [];
      const found: RemoteVideo[] = [];
      for (const item of posts) {
        const video = readVideoPost(item as RawPost);
        if (!video) continue;
        found.push(video);
      }
      if (found.length || posts.length) return found;
    } catch {
      /* try the next appview */
    }
  }
  return [];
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
