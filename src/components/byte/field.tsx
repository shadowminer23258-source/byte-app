import { cn } from "@/lib/cn";
import { LoopIcon } from "@/components/byte/loop-icon";

type Kind = "video" | "loop" | "comment" | "circle" | "square";
type Tone = "violet" | "mint" | "pink";

const TONE: Record<Tone, string> = {
  violet: "var(--color-violet)",
  mint: "var(--color-mint)",
  pink: "var(--color-pink)",
};

const KINDS: Kind[] = ["video", "loop", "comment", "circle", "square"];
const TONES: Tone[] = ["violet", "mint", "pink"];

function mix(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

const MARKS = Array.from({ length: 18 }, (_, index) => {
  const rand = mix(index * 97 + 13);
  return {
    kind: KINDS[Math.floor(rand() * KINDS.length)]!,
    tone: TONES[Math.floor(rand() * TONES.length)]!,
    size: 22 + Math.floor(rand() * 20),
    top: `${6 + rand() * 86}%`,
    left: `${3 + rand() * 90}%`,
    delay: `${-(rand() * 11).toFixed(2)}s`,
    time: `${8 + rand() * 5}s`,
    dx: `${Math.round((rand() - 0.5) * 56)}px`,
    dy: `${Math.round((rand() - 0.5) * 64)}px`,
    turn: `${Math.round((rand() - 0.5) * 24)}deg`,
  };
});

function Glyph({ kind, tone, size }: { kind: Kind; tone: Tone; size: number }) {
  const color = TONE[tone];
  if (kind === "video") {
    return (
      <svg width={size} height={size * 1.45} viewBox="0 0 36 52" aria-hidden="true">
        <path
          fill={color}
          fillRule="evenodd"
          d="M8 2h20a6 6 0 0 1 6 6v36a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V8a6 6 0 0 1 6-6Zm7 16.5v15l12-7.5-12-7.5Z"
        />
      </svg>
    );
  }
  if (kind === "loop") {
    return <LoopIcon style={{ width: size, height: size, color: "#08F7D6" }} />;
  }
  if (kind === "comment") {
    return (
      <svg width={size} height={size * 0.82} viewBox="0 0 52 42" aria-hidden="true">
        <path
          fill={color}
          d="M12 4.5h28a7.5 7.5 0 0 1 7.5 7.5v11A7.5 7.5 0 0 1 40 30.5H23.5L15 38v-7.5H12A7.5 7.5 0 0 1 4.5 23V12A7.5 7.5 0 0 1 12 4.5Z"
        />
      </svg>
    );
  }
  if (kind === "square") {
    return <span className="block" style={{ width: size, height: size, background: color }} aria-hidden="true" />;
  }
  return <span className="block rounded-full" style={{ width: size, height: size, background: color }} aria-hidden="true" />;
}

export function Field({ className }: { className?: string }) {
  return (
    <div className={cn("pointer-events-none overflow-hidden", className)} aria-hidden="true">
      {MARKS.map((mark, index) => (
        <span
          key={index}
          className="byte-bloom absolute"
          style={{
            top: mark.top,
            left: mark.left,
            color: TONE[mark.tone],
            ["--rise-delay" as string]: mark.delay,
            ["--rise-time" as string]: mark.time,
            ["--dx" as string]: mark.dx,
            ["--dy" as string]: mark.dy,
            ["--turn" as string]: mark.turn,
          }}
        >
          <Glyph kind={mark.kind} tone={mark.tone} size={mark.size} />
        </span>
      ))}
    </div>
  );
}
