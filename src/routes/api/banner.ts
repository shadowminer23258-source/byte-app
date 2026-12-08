import { createFileRoute } from "@tanstack/react-router";

const MAX_BODY = 32 * 1024;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

/**
 * GET  /api/banner — the shared Explore banner (`{ mode: "auto" }` when unset).
 * PUT  /api/banner — owner only; `Authorization: Bearer <Bluesky access JWT>`,
 *                    body `{ banner }`. Verified server-side in banner.server.ts.
 */
export const Route = createFileRoute("/api/banner")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { readBanner } = await import("@/lib/byte/banner.server");
          return json(await readBanner());
        } catch (error) {
          console.error("[banner] read failed:", error);
          return json({ error: "The shared banner isn't available here." }, 503);
        }
      },
      PUT: async ({ request }) => {
        const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
        if (!token) return json({ error: "Sign in with Bluesky first." }, 401);
        const raw = await request.text();
        if (raw.length > MAX_BODY) return json({ error: "That banner is too large." }, 413);
        let body: { banner?: unknown } | null = null;
        try {
          body = JSON.parse(raw) as { banner?: unknown };
        } catch {
          body = null;
        }
        const { parseBanner } = await import("@/lib/byte/banner-schema");
        const banner = parseBanner(body?.banner);
        if (!banner) return json({ error: "That banner is missing a headline or has an invalid field." }, 400);
        try {
          const { verifyOwner, writeBanner } = await import("@/lib/byte/banner.server");
          const verdict = await verifyOwner(token);
          if (!verdict.ok) return json({ error: verdict.error }, verdict.status);
          return json(await writeBanner(banner, verdict.did));
        } catch (error) {
          console.error("[banner] write failed:", error);
          return json({ error: "Couldn't save the shared banner. Try again." }, 503);
        }
      },
    },
  },
});
