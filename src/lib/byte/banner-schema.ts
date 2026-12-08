import { isBoardId } from "./model";
import type { RemoteVideo } from "./atproto";

/**
 * Explore hero banner override, shared by the client store and the
 * /api/banner server route. `parseBanner` is the single validator for both:
 * anything malformed returns null, and links are limited to http(s) or
 * same-site paths so a saved banner can never carry `javascript:` URLs.
 */
export type BannerAccent = "violet" | "pink" | "mint";

export type ExploreBanner =
  | { mode: "auto" }
  | { mode: "announcement"; badge: string; headline: string; subtitle: string; accent: BannerAccent; href: string }
  | { mode: "ad"; image: string; headline: string; cta: string; href: string }
  | { mode: "feature"; threadId: string; title: string; href: string; video?: RemoteVideo };

export const AUTO_BANNER: ExploreBanner = { mode: "auto" };

type Loose = Record<string, unknown>;

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function count(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

/** http(s) URL or a same-site path ("/thread/…"); anything else becomes "". */
export function safeHref(value: unknown) {
  const raw = text(value, 500);
  if (!raw) return "";
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
  } catch {
    return "";
  }
}

/** https media URL or "". */
export function safeMedia(value: unknown) {
  const raw = text(value, 1000);
  if (!raw) return "";
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

function parseVideo(value: unknown): RemoteVideo | undefined {
  if (!value || typeof value !== "object") return undefined;
  const v = value as Loose;
  const uri = text(v.uri, 300);
  const cid = text(v.cid, 120);
  const playlist = safeMedia(v.playlist);
  if (!uri.startsWith("at://") || !/^[a-z0-9]+$/i.test(cid) || !playlist) return undefined;
  const createdAt = text(v.createdAt, 40);
  const hint = typeof v.hint === "string" && isBoardId(v.hint) ? v.hint : undefined;
  return {
    uri,
    cid,
    author: text(v.author, 253) || "byte",
    displayName: text(v.displayName, 64),
    avatar: safeMedia(v.avatar),
    text: text(v.text, 3000),
    playlist,
    thumb: safeMedia(v.thumb),
    likes: count(v.likes),
    reposts: count(v.reposts),
    replies: count(v.replies),
    createdAt: Number.isFinite(Date.parse(createdAt)) ? createdAt : new Date().toISOString(),
    alt: text(v.alt, 2000),
    tags: Array.isArray(v.tags) ? v.tags.filter((tag): tag is string => typeof tag === "string").slice(0, 12).map((tag) => tag.slice(0, 64)) : [],
    ...(hint ? { hint } : {}),
  };
}

export function parseBanner(value: unknown): ExploreBanner | null {
  if (!value || typeof value !== "object") return null;
  const b = value as Loose;
  switch (b.mode) {
    case "auto":
      return AUTO_BANNER;
    case "announcement": {
      const headline = text(b.headline, 120);
      if (!headline) return null;
      const accent = b.accent === "pink" || b.accent === "mint" ? b.accent : "violet";
      return {
        mode: "announcement",
        badge: text(b.badge, 24) || "ANNOUNCEMENT",
        headline,
        subtitle: text(b.subtitle, 200),
        accent,
        href: safeHref(b.href),
      };
    }
    case "ad": {
      const headline = text(b.headline, 120);
      if (!headline) return null;
      return { mode: "ad", image: safeMedia(b.image), headline, cta: text(b.cta, 24) || "Open", href: safeHref(b.href) };
    }
    case "feature": {
      const video = parseVideo(b.video);
      const threadId = text(b.threadId, 200) || (video ? `strand-${video.cid}` : "");
      if (!threadId) return null;
      return { mode: "feature", threadId, title: text(b.title, 120), href: safeHref(b.href), ...(video ? { video } : {}) };
    }
    default:
      return null;
  }
}
