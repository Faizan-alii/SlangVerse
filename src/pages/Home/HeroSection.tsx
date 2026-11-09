import type { ReactNode } from "react";
import { motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { ButtonLink } from "../../components/ui/Button";
import { HeroVisual } from "./HeroVisual";
import { useIntro } from "../../components/animations/introContext";
import { fadeUp, lineReveal, strokeDraw, stagger } from "../../animations/variants";

/**
 * One headline line that rises out of a mask. The mask allows overflow sideways and upward so glyphs never clip;
 * `bleed` extends it downward for decorations that sit below the line (the underline).
 */
function MaskLine({ children, bleed = "0.06em" }: { children: ReactNode; bleed?: string }) {
  return (
    <span className="block" style={{ clipPath: `inset(-0.3em -0.4em -${bleed} -0.4em)` }}>
      <motion.span variants={lineReveal} className="block">
        {children}
      </motion.span>
    </span>
  );
}

export function HeroSection() {
  const { played, phase } = useIntro();
  // With the intro, the hero waits under the overlay and reveals as the intro hands off.
  const ready = phase !== "intro";

  return (
    <section aria-labelledby="hero-title" className="container-page grid items-center gap-12 pt-8 pb-16 sm:pt-14 lg:grid-cols-[1.15fr_1fr] lg:gap-8 lg:pt-16 lg:pb-24">
      <motion.div variants={stagger(0.09, played ? 0.12 : 0.05)} initial="hidden" animate={ready ? "show" : "hidden"}>
        <motion.p variants={fadeUp} className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white py-1.5 pr-4 pl-2 text-sm font-semibold">
          <span className="flex gap-0.5 rounded-full bg-violet px-2 py-1" aria-hidden>
            <span className="size-1.5 rounded-full bg-paper" />
            <span className="size-1.5 rounded-full bg-paper" />
            <span className="size-1.5 rounded-full bg-mint" />
          </span>
          Your internet language companion
        </motion.p>

        <motion.h1 variants={stagger(0.11)} id="hero-title" className="mt-6 font-poster text-[clamp(4.25rem,13vw,9.5rem)] leading-[0.84] font-normal tracking-wide">
          <MaskLine>Speak Internet.</MaskLine>
          <MaskLine bleed="0.22em">
            Understand{" "}
            <span className="relative inline-block">
              Everything.
              {/* Hand-drawn underline: a single violet stroke under the word (not the period), drawn after the line lands. */}
              <motion.svg
                variants={strokeDraw}
                aria-hidden
                viewBox="0 0 300 24"
                preserveAspectRatio="none"
                className="pointer-events-none absolute top-[0.8em] left-[0.01em] h-[0.17em] w-[calc(100%-0.32em)] overflow-visible text-violet"
              >
                <path
                  d="M4 15 C 62 6, 150 4, 222 9 S 284 15, 296 11"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  style={{ strokeWidth: "0.075em" }}
                />
              </motion.svg>
            </span>
          </MaskLine>
        </motion.h1>

        <motion.p variants={fadeUp} className="mt-6 max-w-md text-lg leading-relaxed text-muted sm:text-xl">
          From Rizz to Delulu, decode the language of the internet with SlangVerse. No confusion, just vibes.
        </motion.p>

        <motion.div variants={stagger(0.08)} className="mt-8 flex flex-wrap gap-3">
          <motion.div variants={fadeUp}>
            <ButtonLink to="/translator" variant="primary" size="lg" icon={<ArrowRight className="size-5" aria-hidden />}>
              Start Translating
            </ButtonLink>
          </motion.div>
          <motion.div variants={fadeUp}>
            <ButtonLink to="/dictionary" variant="outline" size="lg">
              Explore Slang
            </ButtonLink>
          </motion.div>
        </motion.div>
      </motion.div>

      <HeroVisual />
    </section>
  );
}
