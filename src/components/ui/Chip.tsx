import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../utils/cn";

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  /** Surface the chip sits on; changes the selected style for contrast. */
  tone?: "light" | "dark";
}

/** Toggle pill, modelled on the adjective pills from the reference. */
export function Chip({ selected = false, tone = "light", className, children, type = "button", ...rest }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        "inline-flex h-10 items-center rounded-full border-2 px-4 font-display text-sm font-bold transition-colors duration-200",
        tone === "light" && (selected ? "border-ink bg-ink text-paper" : "border-ink bg-white text-ink hover:bg-lavender"),
        tone === "dark" && (selected ? "border-white bg-white text-violet-deep" : "border-ink bg-transparent text-ink hover:bg-white/30"),
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
