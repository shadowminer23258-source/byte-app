import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { boardById, BOARDS } from "@/lib/byte/model";
import { getSession } from "@/lib/byte/atproto";
import { useByte } from "@/lib/byte/store";
import { Studio } from "@/components/byte/studio";
import { Field } from "@/components/byte/field";
import { Gate, Wizard } from "@/components/byte/gate";

export function Shell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { ready, signedIn, onboarded, intent, openComposer, filters, setFilters, posts, threads, handle, enterSession, logOut, profileEdit, setProfileEdit } = useByte();
  const navigate = useNavigate();
  const [phase, setPhase] = useState<"splash" | "gate" | "wizard" | "boards" | "app">("splash");
  const threadId = pathname.startsWith("/thread/")
    ? decodeURIComponent(pathname.slice("/thread/".length).split("/")[0] ?? "")
    : "";
  const onThread = Boolean(threadId);
  const feed = pathname === "/";

  const boot = useRef(false);
  const route = useRef({ signedIn, onboarded });
  route.current = { signedIn, onboarded };

  useEffect(() => {
    if (!ready || boot.current) return;
    const timer = window.setTimeout(() => {
      boot.current = true;
      const next = route.current;
      setPhase(next.signedIn ? (next.onboarded ? "app" : "boards") : "gate");
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [ready]);

  useEffect(() => {
    if (!boot.current || signedIn) return;
    setPhase("gate");
  }, [signedIn]);

  useEffect(() => {
    if (!pathname.startsWith("/you")) setProfileEdit(false);
  }, [pathname, setProfileEdit]);

  const viewed = threadId ? threads.find((item) => item.id === threadId) : undefined;
  const profileHandle = pathname.startsWith("/u/") ? decodeURIComponent(pathname.slice("/u/".length).split("/")[0] ?? "") : "";
  const boardName = filters.boardId === "all" ? "" : (boardById(filters.boardId)?.name ?? "");
  const onBoard = pathname.startsWith("/boards") && Boolean(boardName);
  const chrome = onThread
    ? {
        title: viewed?.parentId ? "Reply" : "Strand",
        brand: false,
        back: () =>
          viewed?.parentId
            ? void navigate({ to: "/thread/$threadId", params: { threadId: viewed.parentId } })
            : void navigate({ to: "/" }),
      }
    : profileHandle
      ? { title: profileHandle, brand: false, back: () => void navigate({ to: "/" }) }
      : onBoard
      ? { title: boardName, brand: false, back: () => setFilters({ boardId: "all" }) }
      : pathname.startsWith("/boards")
        ? { title: "Explore", brand: false, back: null }
        : pathname.startsWith("/pulse")
          ? { title: "Activity", brand: false, back: null }
          : pathname.startsWith("/you") && profileEdit
            ? { title: "Edit Profile", brand: false, back: () => setProfileEdit(false) }
            : pathname.startsWith("/you")
              ? { title: "Profile", brand: false, back: null }
              : { title: "byte", brand: true, back: null };

  function start() {
    if (onThread) {
      openComposer({ mode: "reply", threadId });
      return;
    }
    openComposer({
      mode: "thread",
      boardId: filters.boardId === "all" ? undefined : filters.boardId,
    });
  }

  const notes = posts.filter((post) => {
    const thread = threads.find((item) => item.id === post.threadId);
    if (!thread) return false;
    const opening = posts.find((item) => item.id === thread.opId);
    return Boolean(opening?.local) && post.id !== opening?.id && post.author !== handle;
  }).length;

  const wide = useWide();

  if (phase === "splash") {
    return <Splash />;
  }
  if (phase === "gate") {
    return (
      <Gate
        onGuest={() => {
          const done = enterSession("guest", "guest");
          setPhase(done ? "app" : "boards");
        }}
        onEnter={() => {
          const handle = getSession()?.handle || "";
          const done = enterSession("at", handle);
          setPhase(done ? "app" : "boards");
        }}
        onLocal={(handle) => {
          const done = enterSession("local", handle);
          setPhase(done ? "app" : "boards");
        }}
      />
    );
  }
  if (phase === "wizard" || phase === "boards") {
    return <Wizard boardsOnly={phase === "boards"} onDone={() => setPhase("app")} />;
  }

  if (wide) {
    return (
      <div className="grid h-dvh grid-cols-[220px_minmax(0,1fr)] bg-bg text-fg min-[1024px]:grid-cols-[220px_minmax(0,1fr)_300px]">
        <Rail
          home={pathname === "/" || onThread}
          search={pathname.startsWith("/boards")}
          pulse={pathname.startsWith("/pulse")}
          you={pathname.startsWith("/you")}
          notes={notes}
          onRecord={start}
          onSignOut={logOut}
        />
        <div className="flex min-h-0 justify-center border-x border-line">
          <div className="flex h-full w-full max-w-[440px] flex-col">
            {!intent && !feed && (
              <header className="byte-header grid shrink-0 grid-cols-[2.5rem_1fr_2.5rem] items-center border-b border-line bg-bg px-2">
                {chrome.back ? (
                  <button type="button" onClick={chrome.back} aria-label="Back" className="tap grid size-10 place-items-center text-white">
                    <ChevronLeft className="size-6" />
                  </button>
                ) : (
                  <span />
                )}
                <p className="flex min-w-0 justify-center">
                  <span className="byte-header-pill truncate">{chrome.title}</span>
                </p>
                <span />
              </header>
            )}
            <div key={pathname} className="byte-enter min-h-0 flex-1 overflow-hidden">
              {feed ? children : <div className="h-full overflow-y-auto px-4 pt-4 pb-6">{children}</div>}
            </div>
          </div>
        </div>
        <Discovery />
        {intent && <Studio intent={intent} />}
      </div>
    );
  }

  return (
    <div className="relative h-dvh overflow-hidden bg-bg text-fg">
      <div className="mx-auto flex h-dvh w-full max-w-md flex-col bg-bg">
        {!intent && (
          <header className="byte-header sticky top-0 z-30 grid shrink-0 grid-cols-[2.5rem_1fr_2.5rem] items-center border-b border-line bg-bg px-2">
            {chrome.back ? (
              <button type="button" onClick={chrome.back} aria-label="Back" className="tap grid size-10 place-items-center text-white">
                <ChevronLeft className="size-6" />
              </button>
            ) : (
              <span />
            )}
            <p className="flex min-w-0 justify-center">
              <span className="byte-header-pill truncate">{chrome.brand ? "byte" : chrome.title}</span>
            </p>
            <span />
          </header>
        )}
        <div key={pathname} className="byte-enter min-h-0 flex-1 overflow-hidden">
          {feed ? children : <div className="h-full overflow-y-auto px-4 pt-4 pb-[var(--byte-dock)]">{children}</div>}
        </div>
        {!intent && (
          <Dock
            home={pathname === "/" || onThread}
            search={pathname.startsWith("/boards")}
            pulse={pathname.startsWith("/pulse")}
            you={pathname.startsWith("/you")}
            recordLabel={onThread ? "Reply with a byte" : "Add byte to strand"}
            notes={notes}
            onPulse={pathname.startsWith("/pulse")}
            onRecord={start}
          />
        )}
      </div>
      {intent && <Studio intent={intent} />}
    </div>
  );
}

function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const apply = () => setWide(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);
  return wide;
}

function Rail({
  home,
  search,
  pulse,
  you,
  notes,
  onRecord,
  onSignOut,
}: {
  home: boolean;
  search: boolean;
  pulse: boolean;
  you: boolean;
  notes: number;
  onRecord: () => void;
  onSignOut: () => void;
}) {
  return (
    <aside className="flex h-dvh flex-col gap-2 border-r border-line bg-bg px-3 py-4">
      <Link to="/" className="byte-header-pill w-fit">byte</Link>
      <nav className="mt-4 flex flex-col gap-1">
        <RailLink to="/" active={home} label="Home" icon={<SolidHome className="size-5" />} />
        <RailLink to="/boards" active={search} label="Explore" icon={<SolidCompass className="size-5" />} />
        <RailLink to="/pulse" active={pulse} label="Activity" icon={<SolidBolt className="size-5" />} badge={notes} />
        <RailLink to="/you" active={you} label="Profile" icon={<SolidPerson className="size-5" />} />
      </nav>
      <button type="button" onClick={onRecord} className="tap mt-4 h-11 rounded-full bg-pink text-sm font-bold text-white">
        Create Byte
      </button>
      <button type="button" onClick={onSignOut} className="tap mt-auto h-11 rounded-full border border-line text-sm font-bold text-white">
        Sign out
      </button>
    </aside>
  );
}

function RailLink({
  to,
  active,
  icon,
  label,
  badge = 0,
}: {
  to: "/" | "/boards" | "/you" | "/pulse";
  active: boolean;
  icon: ReactNode;
  label: string;
  badge?: number;
}) {
  return (
    <Link to={to} className={cn("flex h-11 items-center gap-3 rounded-xl px-2 text-sm font-semibold", active ? "text-white" : "text-faint")}>
      <span className={cn("grid size-9 place-items-center rounded-xl", active ? "bg-violet text-white" : "text-faint")}>{icon}</span>
      {label}
      {badge > 0 && <span className="ml-auto grid min-w-5 place-items-center rounded-full bg-pink px-1 text-[10px] font-bold text-white">{badge}</span>}
    </Link>
  );
}

function Discovery() {
  const { threads, filters, setFilters } = useByte();
  return (
    <aside className="hidden h-dvh flex-col gap-4 overflow-y-auto border-l border-line bg-bg p-4 min-[1024px]:flex">
      <input
        value={filters.q}
        onChange={(event) => setFilters({ q: event.target.value })}
        placeholder="Search strands"
        aria-label="Search strands"
        className="field-input px-4"
      />
      <section>
        <h2 className="text-sm font-bold">Trending Strands</h2>
        <ul className="mt-2 flex flex-col">
          {threads.filter((thread) => !thread.parentId).slice(0, 4).map((thread) => (
            <li key={thread.id} className="border-b border-line">
              <Link to="/thread/$threadId" params={{ threadId: thread.id }} className="block py-2 text-sm font-semibold">
                {thread.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="text-sm font-bold">Byte Boards</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {BOARDS.slice(0, 12).map((board) => (
            <button
              key={board.id}
              type="button"
              onClick={() => setFilters({ boardId: filters.boardId === board.id ? "all" : board.id })}
              className={cn("tap h-8 rounded-full border px-3 text-xs font-semibold", filters.boardId === board.id ? "border-violet bg-violet text-white" : "border-line text-faint")}
            >
              {board.name}
            </button>
          ))}
        </div>
      </section>
    </aside>
  );
}

function Splash() {
  return (
    <div className="relative min-h-dvh overflow-hidden bg-bg text-fg">
      <Field className="absolute inset-0" />
      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center">
        <svg className="byte-mark" viewBox="0 0 120 120" width="156" height="156" aria-hidden="true">
          <defs>
            <radialGradient id="byteMintGlow" cx="46" cy="46" r="40" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#08F7D6" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#08F7D6" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="bytePinkGlow" cx="78" cy="78" r="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF1766" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#FF1766" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g className="byte-live byte-sq">
            <circle cx="46" cy="46" r="40" fill="url(#byteMintGlow)" />
            <rect x="14" y="14" width="64" height="64" rx="0" fill="#08F7D6" />
          </g>
          <g className="byte-live byte-pop">
            <circle cx="78" cy="78" r="48" fill="url(#bytePinkGlow)" />
            <circle cx="78" cy="78" r="37" fill="#FF1766" />
            <path d="M78 78 L78 41 A37 37 0 0 0 41 78 Z" fill="#EAE7F2" />
          </g>
        </svg>
        <h1 className="byte-live byte-reveal byte-splash-pill">byte</h1>
        <SplashTag />
      </div>
    </div>
  );
}

const SPLASH_LINES = [
  { text: "Video Strands", color: "#FFFFFF" },
  { text: "Loops", color: "#08F7D6" },
  { text: "Boards", color: "#FF1766" },
] as const;

function SplashTag() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % SPLASH_LINES.length), 1200);
    return () => window.clearInterval(timer);
  }, []);
  const line = SPLASH_LINES[index] ?? SPLASH_LINES[0];
  return (
    <p key={line.text} className="byte-tag" style={{ color: line.color }}>
      {line.text}
    </p>
  );
}

function SolidHome({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="currentColor" d="M3.8 10.6 12 3.6l8.2 7v8.2a1.4 1.4 0 0 1-1.4 1.4h-4.6v-6.2H9.8v6.2H5.2a1.4 1.4 0 0 1-1.4-1.4v-8.2Z" />
    </svg>
  );
}

function SolidCompass({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M12 2.2a9.8 9.8 0 1 0 0 19.6 9.8 9.8 0 0 0 0-19.6Zm2.7 5.9-1.7 4.7-4.7 1.7 1.7-4.7 4.7-1.7Z"
      />
    </svg>
  );
}

function SolidBolt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="currentColor" d="M13.4 2.2 4.4 13.4h6.2l-1.1 8.4 9.4-11.6h-6.3l.8-8Z" />
    </svg>
  );
}

function SolidPerson({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="7.6" r="3.3" fill="currentColor" />
      <path fill="currentColor" d="M5.1 18.8c.7-3.3 3.3-5.1 6.9-5.1s6.2 1.8 6.9 5.1c.2.9-.5 1.7-1.4 1.7H6.5c-.9 0-1.6-.8-1.4-1.7Z" />
    </svg>
  );
}

function Dock({
  home,
  search,
  pulse,
  you,
  notes,
  onPulse,
  recordLabel,
  onRecord,
}: {
  home: boolean;
  search: boolean;
  pulse: boolean;
  you: boolean;
  notes: number;
  onPulse: boolean;
  recordLabel: string;
  onRecord: () => void;
}) {
  return (
    <nav className="dock fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md border-t border-line bg-bg/95 backdrop-blur-md">
      <div className="grid grid-cols-5 items-center px-1">
        <DockLink to="/" active={home} label="Home" icon={<SolidHome className="size-5 md:size-6" />} />
        <DockLink to="/boards" active={search} label="Explore" icon={<SolidCompass className="size-5 md:size-6" />} />
        <button type="button" onClick={onRecord} aria-label={recordLabel} className="tap flex items-center justify-center">
          <span className="grid size-10 place-items-center rounded-full border-[3px] border-pink md:size-12">
            <span className="size-6 rounded-full bg-pink md:size-8" />
          </span>
        </button>
        <DockLink
          to="/pulse"
          active={pulse}
          label="Activity"
          icon={<SolidBolt className="size-5 md:size-6" />}
          badge={onPulse ? 0 : notes}
        />
        <DockLink to="/you" active={you} label="Profile" icon={<SolidPerson className="size-5 md:size-6" />} />
      </div>
    </nav>
  );
}

function DockLink({
  to,
  active,
  icon,
  label,
  badge = 0,
}: {
  to: "/" | "/boards" | "/you" | "/pulse";
  active: boolean;
  icon: ReactNode;
  label: string;
  badge?: number;
}) {
  return (
    <Link
      to={to}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className="group tap flex h-10 items-center justify-center md:h-12"
    >
      <span className="relative">
        <span
          className={cn(
            "grid size-9 place-items-center rounded-xl transition-colors duration-150 group-active:scale-95 md:size-10",
            active ? "bg-violet text-white" : "text-faint group-hover:bg-violet group-hover:text-white",
          )}
        >
          {icon}
        </span>
        {badge > 0 && (
          <span className="absolute -top-1 -right-1 grid min-w-4 place-items-center rounded-full bg-pink px-1 text-[10px] leading-4 font-bold text-white">
            {badge > 9 ? "9+" : badge}
          </span>
        )}
      </span>
    </Link>
  );
}