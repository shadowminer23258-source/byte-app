import { getStore } from "@netlify/blobs";
import { AUTO_BANNER, parseBanner, type ExploreBanner } from "./banner-schema";
import { OWNER_HANDLE } from "./ranks";

/**
 * Shared Explore banner, stored in Netlify Blobs so every visitor sees the
 * owner's override. One JSON document, read and written whole. Strong
 * consistency so the owner sees their own save on the next read.
 */
const STORE_NAME = "byte-explore-banner";
const KEY = "current";

export type StoredBanner = { banner: ExploreBanner; updatedAt: string | null };

function store() {
  return getStore({ name: STORE_NAME, consistency: "strong" });
}

export async function readBanner(): Promise<StoredBanner> {
  const value = (await store().get(KEY, { type: "json" })) as { banner?: unknown; updatedAt?: unknown } | null;
  return {
    banner: parseBanner(value?.banner) ?? AUTO_BANNER,
    updatedAt: typeof value?.updatedAt === "string" ? value.updatedAt : null,
  };
}

export async function writeBanner(banner: ExploreBanner, did: string): Promise<StoredBanner> {
  const updatedAt = new Date().toISOString();
  await store().setJSON(KEY, { banner, updatedAt, by: did });
  return { banner, updatedAt };
}

const PUBLIC_APPVIEW = "https://public.api.bsky.app";
const ENTRYWAY = "https://bsky.social";
const IDENTITY_TTL = 10 * 60_000;
let owner: { at: number; did: string; pds: string } | null = null;

async function getJson(url: string, init?: RequestInit) {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
  return (await response.json()) as Record<string, unknown>;
}

/** The owner's DID and PDS, resolved from the handle — never from the client. */
async function ownerIdentity() {
  if (owner && Date.now() - owner.at < IDENTITY_TTL) return owner;
  const resolved = await getJson(`${PUBLIC_APPVIEW}/xrpc/com.atproto.identity.resolveHandle?handle=${encodeURIComponent(OWNER_HANDLE)}`);
  const did = String(resolved.did ?? "");
  let docUrl = "";
  if (did.startsWith("did:plc:")) docUrl = `https://plc.directory/${encodeURIComponent(did)}`;
  else if (did.startsWith("did:web:")) docUrl = `https://${did.slice("did:web:".length)}/.well-known/did.json`;
  else throw new Error("The owner handle didn't resolve to a DID.");
  const doc = (await getJson(docUrl)) as { service?: { id?: string; type?: string; serviceEndpoint?: unknown }[] };
  const service = doc.service?.find((item) => item.id?.endsWith("#atproto_pds") || item.type === "AtprotoPersonalDataServer");
  const endpoint = typeof service?.serviceEndpoint === "string" ? service.serviceEndpoint : "";
  if (!endpoint.startsWith("https://")) throw new Error("The owner's DID document has no PDS.");
  owner = { at: Date.now(), did, pds: endpoint.replace(/\/$/, "") };
  return owner;
}

export type OwnerCheck = { ok: true; did: string } | { ok: false; status: number; error: string };

/**
 * Confirm a Bluesky access token belongs to the owner: ask the owner's own
 * PDS (and the bsky.social entryway, which issues tokens for hosted accounts)
 * whose session this is, and compare DIDs.
 */
export async function verifyOwner(accessJwt: string): Promise<OwnerCheck> {
  let identity: { did: string; pds: string };
  try {
    identity = await ownerIdentity();
  } catch (error) {
    console.error("[banner] owner identity lookup failed:", error);
    return { ok: false, status: 503, error: "Couldn't reach Bluesky to check who you are. Try again." };
  }
  for (const base of [...new Set([identity.pds, ENTRYWAY])]) {
    try {
      const response = await fetch(`${base}/xrpc/com.atproto.server.getSession`, {
        headers: { authorization: `Bearer ${accessJwt}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) continue;
      const session = (await response.json()) as { did?: string };
      if (session.did === identity.did) return { ok: true, did: identity.did };
      return { ok: false, status: 403, error: `Only @${OWNER_HANDLE} can change the Explore banner.` };
    } catch {
      /* try the next host */
    }
  }
  return { ok: false, status: 401, error: "Your Bluesky session expired. Sign in again." };
}
