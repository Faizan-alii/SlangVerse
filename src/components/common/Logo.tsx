import { cn } from "../../utils/cn";

interface LogoMarkProps {
  className?: string;
}

/** Chat-bubble mark. Same geometry as public/favicon.svg. */
export function LogoMark({ className }: LogoMarkProps) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8", className)} aria-hidden focusable="false">
      <path
        d="M14 6h36a10 10 0 0 1 10 10v22a10 10 0 0 1-10 10H30l-12 10v-10h-4A10 10 0 0 1 4 38V16A10 10 0 0 1 14 6z"
        fill="var(--color-violet)"
        stroke="var(--color-ink)"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="27" r="4.5" fill="var(--color-paper)" />
      <circle cx="32" cy="27" r="4.5" fill="var(--color-paper)" />
      <circle cx="44" cy="27" r="4.5" fill="var(--color-mint)" />
    </svg>
  );
}

interface LogoProps {
  className?: string;
  /** Dark surfaces flip the wordmark to paper. */
  inverted?: boolean;
}

/** Shared with the cinematic intro, which renders a pixel-identical copy of the logo. */
export const LOGO_ROOT_CLASS = "inline-flex items-center gap-2";
export const WORDMARK_CLASS = "font-display text-xl font-bold tracking-tight";

export function Logo({ className, inverted = false }: LogoProps) {
  return (
    <span className={cn(LOGO_ROOT_CLASS, className)}>
      <LogoMark />
      <span className={cn(WORDMARK_CLASS, inverted ? "text-paper" : "text-ink")}>
        slangverse<span className="text-coral">.</span>
      </span>
    </span>
  );
}
