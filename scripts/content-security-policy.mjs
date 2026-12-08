/**
 * Content-Security-Policy for the deployed Netlify site.
 *
 * Applied through Nitro `routeRules` (vite.config.ts), which sets the header on
 * server-rendered pages AND writes it to `_headers` for static files. Netlify's
 * own `[[headers]]` rules never reach SSR/function responses, so they can't
 * carry this.
 *
 * What each source is for:
 * - AT Protocol: the public AppView (public.api.bsky.app), the bsky.social
 *   entryway, users' PDS hosts (*.bsky.network), PLC directory, and the video
 *   service (video.bsky.app serves the .m3u8 playlists and segments).
 * - hls.js is bundled, but jsDelivr is allowed for its CDN build too.
 * - `blob:` in media-src / worker-src: hls.js plays through MediaSource blob
 *   URLs and transmuxes in a blob: worker; local clips are blob: URLs as well.
 * - grok.com: the "Created with Grok" pill script.
 */
const BLUESKY = [
  "https://bsky.app",
  "https://*.bsky.app",
  "https://bsky.social",
  "https://*.bsky.social",
  "https://*.bsky.network",
];
const JSDELIVR = ["https://jsdelivr.net", "https://*.jsdelivr.net"];
const GROK = ["https://grok.com", "https://*.grok.com"];

const DIRECTIVES = {
  "default-src": ["'self'"],
  // TanStack Start streams inline hydration scripts.
  "script-src": ["'self'", "'unsafe-inline'", ...JSDELIVR, ...GROK],
  "style-src": ["'self'", "'unsafe-inline'", ...GROK],
  "connect-src": ["'self'", ...BLUESKY, "https://plc.directory", ...JSDELIVR, ...GROK],
  "media-src": ["'self'", "blob:", "data:", ...BLUESKY, ...JSDELIVR],
  "worker-src": ["'self'", "blob:"],
  // Avatars (cdn.bsky.app), video thumbnails, YouTube posters, local blobs.
  "img-src": ["'self'", "data:", "blob:", "https:"],
  "font-src": ["'self'", "data:"],
  "frame-src": [
    "https://www.youtube-nocookie.com",
    "https://www.youtube.com",
    "https://player.vimeo.com",
    ...GROK,
  ],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
};

export const CONTENT_SECURITY_POLICY = Object.entries(DIRECTIVES)
  .map(([name, sources]) => `${name} ${sources.join(" ")}`)
  .join("; ");
