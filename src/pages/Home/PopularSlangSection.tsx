import { motion } from "motion/react";
import { ArrowUpRight, TriangleAlert } from "lucide-react";
import { SectionHeading } from "../../components/ui/SectionHeading";
import { Button, ButtonLink } from "../../components/ui/Button";
import { DictionaryCard } from "../../components/dictionary/DictionaryCard";
import { Reveal } from "../../components/common/Reveal";
import { ScrollReveal } from "../../components/animations/ScrollReveal";
import { fadeUp } from "../../animations/variants";
import { useDictionary } from "../../hooks/useDictionary";

/** Dictionary entries shown on the home page. They are read from the real dictionary, so meanings and categories always match it. */
export const POPULAR_SLANG_IDS = ["rizz", "delulu", "sus", "no-cap", "slay", "mid", "bet", "fire"] as const;

export function PopularSlangSection() {
  const state = useDictionary();
  const entries = state.status === "ready" ? POPULAR_SLANG_IDS.map((id) => state.dictionary.byId.get(id)).filter((e) => e !== undefined) : [];

  return (
    <section aria-labelledby="popular-title" className="container-page py-16 lg:py-24">
      <Reveal>
        <SectionHeading
          id="popular-title"
          index="02 — Dictionary"
          title="The words everyone's typing."
          description="Eight common terms from the SlangVerse dictionary. Open one for its meanings, examples and sources."
          action={
            <ButtonLink to="/dictionary" variant="outline" icon={<ArrowUpRight className="size-4" aria-hidden />}>
              See all slang
            </ButtonLink>
          }
        />
      </Reveal>

      {state.status === "error" ? (
        <div role="alert" className="mt-10 flex flex-wrap items-center gap-3 rounded-card border-2 border-ink bg-white p-5">
          <TriangleAlert className="size-5 text-coral-deep" aria-hidden />
          <p className="flex-1">The dictionary couldn't load: {state.message}</p>
          <Button variant="outline" size="sm" onClick={state.retry}>
            Try again
          </Button>
        </div>
      ) : state.status === "loading" ? (
        <ul aria-busy="true" aria-label="Loading dictionary entries" className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {POPULAR_SLANG_IDS.map((id) => (
            <li key={id} className="h-[168px] rounded-card border-2 border-line bg-white" />
          ))}
        </ul>
      ) : (
        <ScrollReveal as="ul" gap={0.06} amount={0.15} className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {entries.map((entry) => (
            <motion.li key={entry.id} variants={fadeUp}>
              <DictionaryCard entry={entry} />
            </motion.li>
          ))}
        </ScrollReveal>
      )}
    </section>
  );
}
