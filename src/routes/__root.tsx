import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { useEffect } from "react";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { ByteProvider } from "@/lib/byte/store";
import { Shell } from "@/components/byte/shell";
import appCss from "../styles.css?url";

const APP_NAME = "Byte";

function StripAttribution() {
  useEffect(() => {
    const mark = /created with grok|built with grok|powered by grok/i;
    function sweep() {
      for (const node of document.body.querySelectorAll("a, button, div, span")) {
        if (!(node instanceof HTMLElement)) continue;
        const text = (node.textContent ?? "").replace(/\s+/g, " ").trim();
        if (text.length > 80 || !mark.test(text)) continue;
        node.remove();
      }
    }
    sweep();
    const observer = new MutationObserver(sweep);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return null;
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: APP_NAME },
      {
        name: "description",
        content: "Byte is a loop of short videos. Like a clip, rebyte it, or reply with one of your own.",
      },
      { name: "theme-color", content: "#0D0814" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "Byte" },
    ],
    links: [
      { rel: "icon", type: "image/png", href: "/icon-192.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.json" },
      { rel: "stylesheet", href: appCss },
    ],
  }),
  component: () => (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <StripAttribution />
        <AuthProvider>
          <ByteProvider>
            <Shell>
              <Outlet />
            </Shell>
          </ByteProvider>
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});
