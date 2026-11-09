import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

export type BadgeTone = "violet" | "mint" | "coral" | "neutral" | "ink";

const toneClasses: Record<BadgeTone, string> = {
  violet: "bg-lavender text-violet-deep",
  mint: "bg-mint-pale text-mint-deep",
  coral: "bg-coral/15 text-coral-deep",
  neutral: "bg-line/70 text-muted",
  ink: "bg-ink text-paper",
};

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

export function Badge({ tone = "neutral", children, className }: BadgeProps) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", toneClasses[tone], className)}>
      {children}
    </span>
  );
}
