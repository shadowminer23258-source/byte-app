import { getSession, refreshAtSession } from "./atproto";
import { parseBanner, type ExploreBanner } from "./banner-schema";

/** Shared banner from the server; null when the service isn't reachable. */
export async function fetchSharedBanner(): Promise<{ banner: ExploreBanner; updatedAt: string | null } | null> {
  try {
    const response = await fetch("/api/banner", { headers: { accept: "application/json" }, cache: "no-store" });
    if (!response.ok) return null;
    const body = (await response.json()) as { banner?: unknown; updatedAt?: unknown };
    const banner = parseBanner(body.banner);
    if (!banner) return null;
    return { banner, updatedAt: typeof body.updatedAt === "string" ? body.updatedAt : null };
  } catch {
    return null;
  }
}

export type PublishResult = { ok: true } | { ok: false; status: number; message: string };

/** Publish the banner for every visitor. Retries once with a refreshed token. */
export async function publishBanner(banner: ExploreBanner): Promise<PublishResult> {
  const current = getSession();
  if (!current) return { ok: false, status: 401, message: "Sign in with the owner's Bluesky account to publish." };
  const send = (jwt: string) =>
    fetch("/api/banner", {
      method: "PUT",
      headers: { "content-type": "application/json", authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ banner }),
    });
  try {
    let response = await send(current.accessJwt);
    if (response.status === 401) {
      const next = await refreshAtSession();
      if (next) response = await send(next.accessJwt);
    }
    if (response.ok) return { ok: true };
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    return { ok: false, status: response.status, message: body.error || "The banner service didn't accept that." };
  } catch {
    return { ok: false, status: 0, message: "The banner service isn't reachable." };
  }
}
