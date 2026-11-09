import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { cn } from "../../utils/cn";

interface PreviewNoticeProps {
  children: ReactNode;
  className?: string;
}

/** Honest label for UI that is designed but not yet backed by a real engine. */
export function PreviewNotice({ children, className }: PreviewNoticeProps) {
  return (
    <p className={cn("flex items-start gap-2 rounded-2xl border border-dashed border-ink/25 bg-white/60 px-3.5 py-2.5 text-sm leading-snug text-muted", className)}>
      <Info className="mt-0.5 size-4 shrink-0 text-violet-deep" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
