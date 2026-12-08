import { Smile } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/cn";
import { headerLook, type RingColor } from "@/lib/byte/model";
import { useByte } from "@/lib/byte/store";

export function ByteMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-9 shrink-0", className)} aria-hidden="true">
      <rect x="2" y="2" width="38" height="38" fill="var(--color-mint)" />
      <circle cx="42" cy="42" r="20" fill="var(--color-pink)" />
    </svg>
  );
}

export function Avatar({
  name,
  smile = false,
  src,
  ring = "violet",
  className,
}: {
  name: string;
  smile?: boolean;
  src?: string;
  ring?: RingColor;
  className?: string;
}) {
  return (
    <span className={cn("inline-grid size-9 shrink-0 rounded-full p-0.5", className)} style={{ background: headerLook(ring).bg }}>
      {src ? (
        <img src={src} alt="" className="size-full rounded-full object-cover" />
      ) : (
        <span className="grid size-full place-items-center rounded-full bg-bg text-sm font-bold text-white" aria-hidden="true">
          {smile ? <Smile className="size-5 fill-current" strokeWidth={1.5} /> : name.slice(0, 1).toUpperCase()}
        </span>
      )}
    </span>
  );
}

export function Verified({ name }: { name: string }) {
  const { verified } = useByte();
  if (!verified.includes(name)) return null;
  return (
    <span className="inline-grid size-4 shrink-0 place-items-center rounded-full bg-violet text-white" title="Verified">
      <svg viewBox="0 0 12 12" className="size-2.5" aria-hidden="true">
        <path d="M2.2 6.2 4.7 8.7 9.8 3.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export function AuthorName({ name, className }: { name: string; className?: string }) {
  const { handle } = useByte();
  const classNames = cn("font-bold", className);
  const link =
    name === handle ? (
      <Link to="/you" className={classNames}>
        {name}
      </Link>
    ) : (
      <Link to="/u/$handle" params={{ handle: name }} className={classNames}>
        {name}
      </Link>
    );
  return (
    <span className="inline-flex min-w-0 items-center gap-1">
      {link}
      <Verified name={name} />
    </span>
  );
}