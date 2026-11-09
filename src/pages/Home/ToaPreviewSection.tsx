import { ArrowRight } from "lucide-react";
import { ButtonLink } from "../../components/ui/Button";
import { Reveal } from "../../components/common/Reveal";
import { ConceptCard } from "../../components/cards/ConceptCard";
import { toaConcepts } from "../../data/siteContent";

export function ToaPreviewSection() {
  return (
    <section aria-labelledby="toa-title" className="container-page py-16 lg:py-24">
      <div className="rounded-panel border-2 border-ink bg-violet p-6 sm:p-10 lg:p-14">
        <Reveal className="grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-end">
          <div>
            <p className="mb-3 font-display text-sm font-bold text-ink/70">04 — Under the hood</p>
            <h2 id="toa-title" className="font-poster text-[clamp(3.25rem,8vw,6.5rem)] leading-[0.88] font-normal tracking-wide">
              Behind the slang is an automaton.
            </h2>
          </div>
          <div>
            <p className="text-lg leading-relaxed font-medium text-ink/85">
              SlangVerse uses concepts from Theory of Automata to recognize patterns and decode internet expressions.
            </p>
            <ButtonLink to="/dfa-lab" variant="primary" className="mt-6" icon={<ArrowRight className="size-4" aria-hidden />}>
              Explore DFA Lab
            </ButtonLink>
          </div>
        </Reveal>

        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {toaConcepts.map((concept, i) => (
            <Reveal as="li" key={concept.id} delay={i * 0.08}>
              <ConceptCard concept={concept} />
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
