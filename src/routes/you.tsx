import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { headerLook, sourcePoster, STAT_BLOCKS, HEADER_LOOKS, type BoardId, type HeaderTone, type RingColor, type StatBlock } from "@/lib/byte/model";
import { useByte } from "@/lib/byte/store";
import { loadAuthorVideos, useAt } from "@/lib/byte/atproto";
import { Avatar, Verified } from "@/components/byte/mark";
import { ModBadge } from "@/components/byte/mod";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/you")({ component: YouPage });

function YouPage() {
  const {
    ready,
    handle,
    name,
    bio,
    avatar,
    ring,
    header,
    blocks,
    guest,
    loops,
    following,
    posts,
    threads,
    rebyted,
    openComposer,
    profileEdit,
    setProfileEdit,
    interests,
    saveInterests,
    logOut,
    rank,
    roles,
    setRole,
    banned,
    unbanUser,
    addRemoteVideos,
  } = useByte();
  const { profile: network } = useAt();
  const actor = network?.handle || handle;
  useEffect(() => {
    if (!actor || actor === "guest") return;
    let stop = false;
    void loadAuthorVideos(actor)
      .then((videos) => {
        if (!stop) addRemoteVideos(videos);
      })
      .catch(() => undefined);
    return () => {
      stop = true;
    };
  }, [actor, addRemoteVideos]);
  const [tab, setTab] = useState<"bytes" | "strands" | "rebytes">("bytes");

  if (!ready) {
    return (
      <main>
        <h1 className="text-4xl font-extrabold tracking-tight">Profile</h1>
      </main>
    );
  }

  const mine = posts.filter((post) => post.local || post.author === handle);
  const strands = threads.filter((thread) => mine.some((post) => post.id === thread.opId));
  const rebytePosts = posts.filter((post) => rebyted.includes(post.id));
  const shown = tab === "bytes" ? mine : tab === "rebytes" ? rebytePosts : [];
  const loopTotal = Object.values(loops).reduce((sum, count) => sum + count, 0);

  const stats: Record<StatBlock, { label: string; value: number; mint?: boolean }> = {
    loops: { label: "Loops", value: loopTotal, mint: true },
    followers: { label: "Followers", value: network?.followersCount ?? 0 },
    following: { label: "Following", value: network?.followsCount ?? following.length },
    bytes: { label: "Bytes", value: mine.length },
    strands: { label: "Strands", value: strands.length },
    rebytes: { label: "Rebytes", value: rebytePosts.length },
  };

  return (
    <main>
      <section className="-mx-4 -mt-4 px-4 pt-5 pb-4 text-white" style={{ background: headerLook(header).bg }}>
        <div className="flex items-center gap-4">
          <Avatar name={network?.displayName || name || handle || "you"} src={network?.avatar || avatar} ring={ring} className="size-16 text-xl" />
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 truncate text-3xl leading-none font-extrabold tracking-tight">
              {network?.displayName || name || "Guest"}
              <Verified name={network?.handle || handle} />
              <ModBadge name={network?.handle || handle} />
            </h1>
            <p className="mt-1 font-semibold">@{network?.handle || handle || "guest"}</p>
          </div>
        </div>
        {(network?.description || bio) && <p className="mt-4 text-sm leading-relaxed">{network?.description || bio}</p>}
        {guest && <p className="mt-3 text-sm text-white/75">Guest on this phone. Create an account from a fresh visit to keep a passcode.</p>}
        {blocks.length > 0 && (
          <div className={cn("mt-4 grid gap-2 text-center", blocks.length === 1 ? "grid-cols-1" : blocks.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
            {blocks.map((id) => (
              <Stat key={id} label={stats[id].label} value={stats[id].value} mint={stats[id].mint} />
            ))}
          </div>
        )}
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={() => setProfileEdit(true)} className="tap h-11 flex-1 rounded-full border border-white/30 text-sm font-semibold">
            Edit profile
          </button>
          <button type="button" onClick={() => openComposer({ mode: "thread" })} className="tap h-11 shrink-0 rounded-full bg-pink px-4 text-sm font-bold text-white">
            New
          </button>
        </div>
        <button type="button" onClick={logOut} className="tap mt-2 h-11 w-full rounded-full border border-white/40 text-sm font-bold text-white">
          Sign out
        </button>
        {rank !== "user" && (
          <div className="mt-4 rounded-2xl border border-white/20 p-3">
            <p className="text-xs font-extrabold tracking-wide text-white">MOD PANEL</p>
            <p className="mt-2 text-xs font-semibold text-white/70">Roles</p>
            {Object.keys(roles).length === 0 ? (
              <p className="mt-1 text-sm text-white/75">No extra moderators yet.</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-2">
                {Object.entries(roles).map(([name, role]) => (
                  <li key={name} className="flex items-center justify-between gap-2 text-sm">
                    <span>@{name} · {role === "head" ? "Head Mod" : "Mod"}</span>
                    {(rank === "owner" || (rank === "head" && role === "mod")) && (
                      <button type="button" onClick={() => setRole(name, "user")} className="tap rounded-full bg-white px-3 py-1 text-xs font-bold text-[#0d0814]">
                        Demote
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs font-semibold text-white/70">Bans</p>
            {banned.length === 0 ? (
              <p className="mt-1 text-sm text-white/75">No banned accounts.</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-2">
                {banned.map((name) => (
                  <li key={name} className="flex items-center justify-between gap-2 text-sm">
                    <span>@{name}</span>
                    <button type="button" onClick={() => unbanUser(name)} className="tap rounded-full bg-white px-3 py-1 text-xs font-bold text-[#0d0814]">
                      Unban
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
      <div className="-mx-4 h-px bg-line" />
      <div className="mt-4">
        <p className="text-xs font-semibold text-faint">Boards</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {PROFILE_BOARDS.map((board) => {
            const on = board.ids.some((id) => interests.includes(id));
            return (
              <button
                key={board.label}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  const next = on
                    ? interests.filter((id) => !board.ids.includes(id))
                    : [...interests, ...board.ids.filter((id) => !interests.includes(id))];
                  saveInterests(next);
                }}
                className={cn("tap h-9 rounded-full border px-3 text-xs font-bold", on ? "border-violet bg-violet text-white" : "border-line text-faint")}
              >
                {board.label}
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {(["bytes", "strands", "rebytes"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={cn(
              "tap h-11 rounded-full border text-sm font-semibold capitalize",
              tab === item ? "border-violet bg-violet text-white" : "border-line bg-surface text-faint",
            )}
          >
            {item}
          </button>
        ))}
      </div>
      {tab === "strands" ? (
        strands.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No strands yet.</p>
        ) : (
          <ul className="mt-3">
            {strands.map((thread) => (
              <li key={thread.id} className="border-b border-line">
                <Link to="/thread/$threadId" params={{ threadId: thread.id }} className="flex min-h-14 items-center font-semibold">
                  {thread.title}
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(tab === "bytes" ? mine : shown).map((post) => {
            const thread = threads.find((item) => item.id === post.threadId);
            const poster = sourcePoster(post.source);
            return (
              <Link key={post.id} to="/thread/$threadId" params={{ threadId: post.threadId }} className="block">
                <span className="relative block aspect-[9/16] overflow-hidden rounded-2xl bg-surface">
                  {poster && <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover" />}
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-void p-2 text-xs font-semibold">
                    {thread?.title ?? post.caption}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      )}
      {(tab !== "strands" && (tab === "bytes" ? mine : shown).length === 0) && (
        <p className="mt-4 text-sm text-muted">Nothing here yet.</p>
      )}
      {profileEdit && <EditSheet onClose={() => setProfileEdit(false)} />}
    </main>
  );
}

function moveBlock(blocks: StatBlock[], index: number, step: number) {
  const next = index + step;
  if (next < 0 || next >= blocks.length) return blocks;
  const copy = blocks.slice();
  const [item] = copy.splice(index, 1);
  if (!item) return blocks;
  copy.splice(next, 0, item);
  return copy;
}

const PROFILE_BOARDS: { label: string; ids: BoardId[] }[] = [
  { label: "Gaming", ids: ["gaming"] },
  { label: "Arcade", ids: ["cuts"] },
  { label: "Comedy & Skits", ids: ["comedy", "skits"] },
  { label: "Music & Soundbytes", ids: ["music", "soundbytes"] },
  { label: "Movies & TV", ids: ["movies", "tv"] },
  { label: "Night", ids: ["night"] },
  { label: "Tech & AI", ids: ["gear", "ai"] },
  { label: "Art & Loops", ids: ["art", "loops"] },
];

function LookSwatches({ value, onPick }: { value: HeaderTone; onPick: (id: HeaderTone) => void }) {
  const mixes = HEADER_LOOKS.filter((look) => !("wash" in look));
  const washes = HEADER_LOOKS.filter((look) => "wash" in look);
  return (
    <>
      <div className="mt-2 grid grid-cols-8 gap-2">
        {mixes.map((look) => (
          <button
            key={look.id}
            type="button"
            aria-label={look.id === "plain" ? "Default" : look.id}
            onClick={() => onPick(look.id)}
            className={cn("size-8 rounded-full border-2", value === look.id ? "border-white" : "border-transparent")}
            style={{ background: look.bg }}
          />
        ))}
      </div>
      <div className="mt-2 grid grid-cols-4 gap-2">
        {washes.map((look) => (
          <button
            key={look.id}
            type="button"
            aria-label={look.id}
            onClick={() => onPick(look.id)}
            className={cn("h-8 rounded-full border-2", value === look.id ? "border-white" : "border-transparent")}
            style={{ background: look.bg }}
          />
        ))}
      </div>
    </>
  );
}

function Stat({ label, value, mint = false }: { label: string; value: number; mint?: boolean }) {
  return (
    <div className="rounded-2xl bg-surface px-2 py-3">
      <p className={cn("text-lg font-extrabold tabular-nums", mint && "text-mint")}>{value}</p>
      <p className="text-xs text-faint">{label}</p>
    </div>
  );
}

function EditSheet({ onClose }: { onClose: () => void }) {
  const { handle, name, bio, avatar, ring, header, blocks, updateProfile } = useByte();
  const [nextHandle, setHandle] = useState(handle);
  const [nextName, setName] = useState(name);
  const [nextBio, setBio] = useState(bio);
  const [photo, setPhoto] = useState(avatar);
  const [nextRing, setRing] = useState<RingColor>(ring);
  const [nextHeader, setHeader] = useState<HeaderTone>(header);
  const [nextBlocks, setBlocks] = useState<StatBlock[]>(blocks);
  const [hint, setHint] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-void/70">
      <form
        className="byte-sheet max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-bg px-5 pt-5 pb-8"
        onSubmit={(event) => {
          event.preventDefault();
          const error = updateProfile({
            handle: nextHandle,
            name: nextName,
            bio: nextBio,
            avatar: photo,
            ring: nextRing,
            header: nextHeader,
            blocks: nextBlocks,
          });
          setHint(error);
          if (!error) onClose();
        }}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line" />
        <h2 className="text-2xl font-extrabold">Edit profile</h2>
        <div className="mt-4 flex items-center gap-3">
          <Avatar name={nextName || nextHandle || "you"} src={photo} ring={nextRing} className="size-16 text-lg" />
          <div className="flex flex-col gap-2">
            <label className="tap inline-flex h-10 cursor-pointer items-center rounded-full border border-line px-4 text-sm font-semibold">
              Change photo
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (!file) return;
                  const url = URL.createObjectURL(file);
                  const image = new Image();
                  image.onload = () => {
                    const canvas = document.createElement("canvas");
                    canvas.width = 256;
                    canvas.height = 256;
                    const ctx = canvas.getContext("2d");
                    if (!ctx) return;
                    const side = Math.min(image.width, image.height);
                    ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 256, 256);
                    setPhoto(canvas.toDataURL("image/jpeg", 0.82));
                    URL.revokeObjectURL(url);
                  };
                  image.src = url;
                }}
              />
            </label>
            {photo && (
              <button type="button" onClick={() => setPhoto("")} className="h-10 text-left text-sm font-semibold text-muted">
                Remove photo
              </button>
            )}
          </div>
        </div>
        <p className="mt-4 text-xs font-semibold text-faint">Ring</p>
        <LookSwatches value={nextRing} onPick={setRing} />
        <p className="mt-4 text-xs font-semibold text-faint">Header</p>
        <div className="mt-2 h-12 rounded-2xl border border-line" style={{ background: headerLook(nextHeader).bg }} />
        <LookSwatches value={nextHeader} onPick={setHeader} />
        <p className="mt-4 text-xs font-semibold text-faint">Blocks</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {nextBlocks.map((id, index) => (
            <span key={id} className="inline-flex items-center gap-1 rounded-full bg-violet py-1 pr-1 pl-3 text-xs font-bold text-white">
              {id}
              <button type="button" aria-label={`Move ${id} left`} onClick={() => setBlocks((current) => moveBlock(current, index, -1))} className="grid size-6 place-items-center">
                ‹
              </button>
              <button
                type="button"
                aria-label={`Remove ${id}`}
                onClick={() => setBlocks((current) => current.filter((item) => item !== id))}
                className="grid size-6 place-items-center"
              >
                ×
              </button>
            </span>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {STAT_BLOCKS.filter((id) => !nextBlocks.includes(id)).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setBlocks((current) => (current.length >= 6 ? current : [...current, id]))}
              className="tap h-8 rounded-full border border-line px-3 text-xs font-semibold capitalize"
            >
              Drop in {id}
            </button>
          ))}
        </div>
        <label className="mt-4 block text-xs font-semibold text-faint">
          Display name
          <input value={nextName} onChange={(event) => setName(event.target.value.slice(0, 32))} aria-label="Display name" className="field-input mt-1 px-4" />
        </label>
        <label className="mt-3 block text-xs font-semibold text-faint">
          Handle
          <input value={nextHandle} onChange={(event) => setHandle(event.target.value.slice(0, 18))} aria-label="Handle" autoCapitalize="none" className="field-input mt-1 px-4" />
        </label>
        <label className="mt-3 block text-xs font-semibold text-faint">
          Bio
          <textarea value={nextBio} onChange={(event) => setBio(event.target.value.slice(0, 80))} aria-label="Bio" rows={3} className="mt-1 w-full resize-none rounded-2xl border border-line bg-surface px-4 py-3" />
          <span className="mt-1 block text-right">{nextBio.length}/80</span>
        </label>
        {hint && <p className="mt-2 text-sm text-muted">{hint}</p>}
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onClose} className="tap h-12 flex-1 rounded-full border border-line font-semibold">
            Cancel
          </button>
          <button type="submit" className="tap h-12 flex-1 rounded-full bg-violet font-bold text-white">
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
