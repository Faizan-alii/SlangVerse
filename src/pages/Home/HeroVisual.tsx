import { motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { cn } from "../../utils/cn";

/**
 * A staggered stack of mint / violet / coral "message" slabs, each a slang → meaning pair.
 * Decorative (the same content exists as real text elsewhere), so it's hidden from assistive tech.
 */
const slabs = [
  { term: "Rizz", meaning: "charm", surface: "bg-mint", rotate: -4, offset: "sm:mr-[14%]" },
  { term: "Sus", meaning: "suspicious", surface: "bg-violet", rotate: 3, offset: "ml-[8%] sm:ml-[18%]" },
  { term: "Delulu", meaning: "delusional, hopefully", surface: "bg-coral", rotate: -2, offset: "sm:mr-[6%] sm:ml-[4%]" },
] as const;

export function HeroVisual() {
  return (
    <div aria-hidden className="relative mx-auto flex w-full max-w-[520px] flex-col gap-3 select-none sm:gap-0">
      {slabs.map((slab, i) => (
        <motion.div
          key={slab.term}
          className={cn("relative", slab.offset, i > 0 && "sm:-mt-3")}
          style={{ zIndex: i + 1 }}
          initial={{ opacity: 0, y: 36, rotate: 0 }}
          animate={{ opacity: 1, y: 0, rotate: slab.rotate }}
          transition={{ delay: 0.3 + i * 0.14, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          whileHover={{ rotate: 0, y: -6, transition: { duration: 0.25 } }}
        >
          <div className={cn(slab.surface, "rounded-[1.75rem] border-2 border-ink p-4 shadow-sticker sm:p-5")}>
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold">slangverse.</span>
              <span className="flex gap-1 rounded-full bg-ink px-2 py-1.5">
                <span className="size-1.5 rounded-full bg-paper" />
                <span className="size-1.5 rounded-full bg-paper" />
                <span className="size-1.5 rounded-full bg-paper" />
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="relative rounded-[1.1rem] bg-white px-4 pt-2 pb-1">
                <span className="font-poster text-5xl leading-none tracking-wide sm:text-6xl">{slab.term}</span>
                <span className="absolute -bottom-1.5 left-5 size-3.5 rotate-45 bg-white" />
              </span>
              <span className="flex items-center gap-2 font-display text-xl leading-tight font-bold sm:text-2xl">
                <ArrowRight className="size-5 shrink-0" strokeWidth={2.75} />
                {slab.meaning}
              </span>
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}
