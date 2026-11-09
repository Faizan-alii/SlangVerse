import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

interface SectionHeadingProps {
  /** Short index such as "01" shown before the title. */
  index?: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "left" | "center";
  action?: ReactNode;
  id?: string;
  className?: string;
}

export function SectionHeading({ index, title, description, align = "left", action, id, className }: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-6 md:flex-row md:items-end md:justify-between",
        align === "center" && "items-center text-center md:flex-col md:items-center",
        className,
      )}
    >
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        {index ? <p className="mb-3 font-display text-sm font-bold text-muted">{index}</p> : null}
        <h2 id={id} className="text-4xl font-bold leading-[1.02] sm:text-5xl">
          {title}
        </h2>
        {description ? <p className="mt-4 text-lg leading-relaxed text-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
