import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowRight } from "lucide-react";
import { cn } from "../../utils/cn";
import { SlangBubble } from "../../components/common/SlangBubble";
import { useIntro } from "../../components/animations/introContext";
import { ease } from "../../animations/transitions";
import { heroSlabs } from "./heroSlabs";

/**
 * A staggered stack of mint / violet / coral "message" slabs, each a slang → meaning pair.
 * Decorative (the same content exists as real text elsewhere), so it's hidden from assistive tech.
 *
 * Two entrances:
 *  - after the cinematic intro: slabs sit at their final angle and only fade in, because the
 *    intro's flying bubbles have just landed exactly on their bubbles;
 *  - otherwise: slabs rise and rotate into place.
 */
export function HeroVisual() {
  const { played, phase } = useIntro();
  const reduceMotion = useReducedMotion();
  const { scrollY } = useScroll();
  // Gentle parallax: the stack drifts up a little slower than the page as the hero scrolls away.
  const drift = useTransform(scrollY, [0, 700], [0, -48]);
  const landed = phase === "land" || phase === "done";

  return (
    <motion.div
      aria-hidden
      style={reduceMotion ? undefined : { y: drift }}
      className="relative mx-auto flex w-full max-w-[520px] flex-col gap-3 select-none sm:gap-0"
    >
      {heroSlabs.map((slab, i) => (
        <motion.div
          key={slab.id}
          className={cn("relative", slab.offset, i > 0 && "sm:-mt-3")}
          style={{ zIndex: i + 1 }}
          initial={played ? { opacity: 0, y: 0, rotate: slab.rotate } : { opacity: 0, y: 36, rotate: 0 }}
          animate={played ? { opacity: landed ? 1 : 0, y: 0, rotate: slab.rotate } : { opacity: 1, y: 0, rotate: slab.rotate }}
          transition={played ? { duration: 0.35, ease: ease.out } : { delay: 0.3 + i * 0.14, duration: 0.8, ease: ease.out }}
          whileHover={{ rotate: 0, y: -6, transition: { duration: 0.25, ease: ease.out } }}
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
              <SlangBubble term={slab.term} introTarget={slab.id} />
              <span className="flex items-center gap-2 font-display text-xl leading-tight font-bold sm:text-2xl">
                <ArrowRight className="size-5 shrink-0" strokeWidth={2.75} />
                {slab.meaning}
              </span>
            </div>
          </div>
        </motion.div>
      ))}
    </motion.div>
  );
}
