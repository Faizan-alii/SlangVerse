import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

type Surface = "violet" | "mint" | "coral" | "lavender";

const surfaceClasses: Record<Surface, string> = {
  violet: "bg-violet",
  mint: "bg-mint",
  coral: "bg-coral",
  lavender: "bg-lavender",
};

interface PageHeaderProps {
  title: string;
  description: ReactNode;
  surface?: Surface;
  children?: ReactNode;
}

/** Colour-slab header used on every inner page, echoing the full-bleed screens of the reference. */
export function PageHeader({ title, description, surface = "violet", children }: PageHeaderProps) {
  return (
    <div className="container-page pt-4">
      <header className={cn("relative overflow-hidden rounded-panel border-2 border-ink px-6 py-12 sm:px-10 sm:py-16", surfaceClasses[surface])}>
        <h1 className="font-poster text-[clamp(3.5rem,11vw,8.5rem)] leading-[0.86] font-normal tracking-wide">{title}</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed font-medium text-ink/80">{description}</p>
        {children}
      </header>
    </div>
  );
}
