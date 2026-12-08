import type { CSSProperties } from "react";

export function LoopIcon({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 48 48" className={className} style={style} fill="none" aria-hidden="true">
      <path d="M14 16a12 12 0 1 1-2.2 8" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M14 10.5V17h6.5" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
