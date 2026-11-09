import { motion, type Variants } from "motion/react";
import { ArrowRight } from "lucide-react";
import { ButtonLink } from "../../components/ui/Button";
import { HeroVisual } from "./HeroVisual";

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } },
};

const item: Variants = {
  hidden: { opacity: 0, y: 22 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
};

export function HeroSection() {
  return (
    <section aria-labelledby="hero-title" className="container-page grid items-center gap-12 pt-8 pb-16 sm:pt-14 lg:grid-cols-[1.15fr_1fr] lg:gap-8 lg:pt-16 lg:pb-24">
      <motion.div variants={container} initial="hidden" animate="show">
        <motion.p variants={item} className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white py-1.5 pr-4 pl-2 text-sm font-semibold">
          <span className="flex gap-0.5 rounded-full bg-violet px-2 py-1" aria-hidden>
            <span className="size-1.5 rounded-full bg-paper" />
            <span className="size-1.5 rounded-full bg-paper" />
            <span className="size-1.5 rounded-full bg-mint" />
          </span>
          Your internet language companion
        </motion.p>

        <h1 id="hero-title" className="mt-6 font-poster text-[clamp(4.25rem,13vw,9.5rem)] leading-[0.84] font-normal tracking-wide">
          <motion.span variants={item} className="block">
            Speak Internet.
          </motion.span>
          <motion.span variants={item} className="block">
            Understand{" "}
            <span className="relative inline-block">
              <span className="absolute inset-x-[-0.08em] top-[0.12em] bottom-[0.02em] -z-10 -rotate-1 rounded-[0.18em] bg-mint" aria-hidden />
              Everything.
            </span>
          </motion.span>
        </h1>

        <motion.p variants={item} className="mt-6 max-w-md text-lg leading-relaxed text-muted sm:text-xl">
          From Rizz to Delulu, decode the language of the internet with SlangVerse. No confusion, just vibes.
        </motion.p>

        <motion.div variants={item} className="mt-8 flex flex-wrap gap-3">
          <ButtonLink to="/translator" variant="primary" size="lg" icon={<ArrowRight className="size-5" aria-hidden />}>
            Start Translating
          </ButtonLink>
          <ButtonLink to="/dictionary" variant="outline" size="lg">
            Explore Slang
          </ButtonLink>
        </motion.div>
      </motion.div>

      <HeroVisual />
    </section>
  );
}
