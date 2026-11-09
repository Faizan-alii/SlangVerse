import { cn } from "../../utils/cn";

interface SlangBubbleProps {
  term: string;
  /** Marks this bubble as a landing spot for the intro animation. */
  introTarget?: string;
  className?: string;
}

/** White chat bubble with a poster-type slang term. Used in the hero slabs and the intro. */
export function SlangBubble({ term, introTarget, className }: SlangBubbleProps) {
  return (
    <span data-intro-target={introTarget} className={cn("relative inline-block rounded-[1.1rem] bg-white px-4 pt-2 pb-1", className)}>
      <span className="font-poster text-5xl leading-none tracking-wide sm:text-6xl">{term}</span>
      <span className="absolute -bottom-1.5 left-5 size-3.5 rotate-45 bg-white" />
    </span>
  );
}
