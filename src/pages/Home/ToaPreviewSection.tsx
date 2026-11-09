import { motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { ButtonLink } from "../../components/ui/Button";
import { ConceptCard } from "../../components/cards/ConceptCard";
import { ScrollReveal } from "../../components/animations/ScrollReveal";
import { fadeUp, lineReveal } from "../../animations/variants";
import { ease } from "../../animations/transitions";
import { toaConcepts } from "../../data/siteContent";

export function ToaPreviewSection() {
  const reduceMotion = useReducedMotion();

  return (
    <section aria-labelledby="toa-title" className="container-page py-16 lg:py-24">
      {/* The violet block opens from a slightly inset frame: a single clip-path reveal, played once. */}
      <motion.div
        className="rounded-panel border-2 border-ink bg-violet p-6 sm:p-10 lg:p-14"
        initial={reduceMotion ? false : { clipPath: "inset(6% 4% 6% 4% round 2.5rem)" }}
        whileInView={{ clipPath: "inset(0% 0% 0% 0% round 2.5rem)" }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.9, ease: ease.outExpo }}
      >
        <ScrollReveal gap={0.12} delay={0.15} amount={0.4} className="grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-end">
          <div>
            <motion.p variants={fadeUp} className="mb-3 font-display text-sm font-bold text-ink/70">
              04 — Under the hood
            </motion.p>
            <h2 id="toa-title" className="font-poster text-[clamp(3.25rem,8vw,6.5rem)] leading-[0.88] font-normal tracking-wide">
              <span className="block" style={{ clipPath: "inset(-0.3em -0.4em -0.06em -0.4em)" }}>
                <motion.span variants={lineReveal} className="block">
                  Behind the slang is an automaton.
                </motion.span>
              </span>
            </h2>
          </div>
          <motion.div variants={fadeUp}>
            <p className="text-lg leading-relaxed font-medium text-ink/85">
              SlangVerse uses concepts from Theory of Automata to recognize patterns and decode internet expressions.
            </p>
            <ButtonLink to="/dfa-lab" variant="primary" className="mt-6" icon={<ArrowRight className="size-4" aria-hidden />}>
              Explore DFA Lab
            </ButtonLink>
          </motion.div>
        </ScrollReveal>

        <ScrollReveal as="ul" gap={0.1} amount={0.25} className="mt-10 grid gap-4 md:grid-cols-3">
          {toaConcepts.map((concept) => (
            <motion.li key={concept.id} variants={fadeUp}>
              <ConceptCard concept={concept} />
            </motion.li>
          ))}
        </ScrollReveal>
      </motion.div>
    </section>
  );
}
