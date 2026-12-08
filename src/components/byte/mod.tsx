import { useState } from "react";
import { canAssign, canModerate, rankOf, type ModRank } from "@/lib/byte/ranks";
import { useByte } from "@/lib/byte/store";
import { cn } from "@/lib/cn";

export function rankFor(name: string, roles: Record<string, "head" | "mod">) {
  return rankOf(name, roles);
}

export function ModBadge({ name }: { name: string }) {
  const { roles } = useByte();
  const rank = rankOf(name, roles);
  if (rank !== "owner" && rank !== "head" && rank !== "mod") return null;
  const label = rank === "owner" ? "OWNER" : rank === "head" ? "HEAD MOD" : "MOD";
  return <span className="rounded-md bg-violet px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide text-white">{label}</span>;
}

export function ModMenu({ author, postId }: { author: string; postId?: string }) {
  const { rank, roles, kickUser, banUser, modRemove, setRole } = useByte();
  const [open, setOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);
  const target = rankOf(author, roles);
  const moderate = canModerate(rank, target);
  const assign = rank === "owner" || rank === "head";
  if (!moderate && !(assign && target !== "owner")) return null;
  return (
    <span className="relative">
      <button type="button" aria-label="Moderator actions" onClick={() => setOpen((value) => !value)} className="tap grid size-8 place-items-center rounded-full text-sm font-bold text-white">
        ···
      </button>
      {open && (
        <span className="absolute right-0 bottom-9 z-30 flex w-48 flex-col overflow-hidden rounded-2xl border border-line bg-surface text-left shadow-lg">
          {moderate && (
            <>
              <button type="button" className="tap px-3 py-2 text-left text-sm font-semibold" onClick={() => { kickUser(author); setOpen(false); }}>
                Kick User
              </button>
              <button type="button" className="tap px-3 py-2 text-left text-sm font-semibold text-pink" onClick={() => { banUser(author); setOpen(false); }}>
                Ban User
              </button>
            </>
          )}
          {postId && moderate && (
            <button type="button" className="tap px-3 py-2 text-left text-sm font-semibold" onClick={() => { modRemove(postId); setOpen(false); }}>
              Mod: Remove Byte
            </button>
          )}
          {assign && target !== "owner" && (rank === "owner" || target !== "head") && (
            <button type="button" className="tap px-3 py-2 text-left text-sm font-semibold text-violet" onClick={() => { setRoleOpen(true); setOpen(false); }}>
              Manage Mod Role
            </button>
          )}
        </span>
      )}
      {roleOpen && <RoleModal author={author} target={target} actor={rank} onClose={() => setRoleOpen(false)} onSave={setRole} />}
    </span>
  );
}

function RoleModal({
  author,
  target,
  actor,
  onClose,
  onSave,
}: {
  author: string;
  target: ModRank;
  actor: ModRank;
  onClose: () => void;
  onSave: (author: string, role: "head" | "mod" | "user") => void;
}) {
  const options = (["head", "mod", "user"] as const).filter((role) => canAssign(actor, target, role));
  const [next, setNext] = useState<"head" | "mod" | "user">(options.includes("mod") ? "mod" : options[0] ?? "user");
  return (
    <span className="fixed inset-0 z-50 flex items-end justify-center bg-void/70">
      <span className="w-full max-w-md rounded-t-3xl bg-bg px-5 pt-5 pb-8">
        <span className="block text-2xl font-extrabold">Manage Mod Role</span>
        <span className="mt-1 block text-sm text-muted">@{author}</span>
        <span className="mt-4 grid gap-2">
          {options.map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setNext(role)}
              className={cn("tap h-11 rounded-full text-sm font-bold", next === role ? "bg-violet text-white" : "border border-line text-faint")}
            >
              {role === "head" ? "Head Mod" : role === "mod" ? "Mod" : "Member"}
            </button>
          ))}
        </span>
        <span className="mt-4 flex gap-2">
          <button type="button" onClick={onClose} className="tap h-12 flex-1 rounded-full border border-line font-semibold">Cancel</button>
          <button type="button" onClick={() => { onSave(author, next); onClose(); }} className="tap h-12 flex-1 rounded-full bg-violet font-bold text-white">Save</button>
        </span>
      </span>
    </span>
  );
}
