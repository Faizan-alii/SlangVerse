import { motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { SectionHeading } from "../../components/ui/SectionHeading";
import { ButtonLink } from "../../components/ui/Button";
import { SlangCard } from "../../components/cards/SlangCard";
import { Reveal } from "../../components/common/Reveal";
import { ScrollReveal } from "../../components/animations/ScrollReveal";
import { fadeUp } from "../../animations/variants";
import { getSlangById, popularSlangIds } from "../../data/mockSlangData";
import type { SlangEntry } from "../../types/slang";

const popular = popularSlangIds.map(getSlangById).filter((entry): entry is SlangEntry => Boolean(entry));

export function PopularSlangSection() {
  return (
    <section aria-labelledby="popular-title" className="container-page py-16 lg:py-24">
      <Reveal>
        <SectionHeading
          id="popular-title"
          index="02 — Dictionary"
          title="The words everyone's typing."
          description="Eight terms you'll see in any group chat this week."
          action={
            <ButtonLink to="/dictionary" variant="outline" icon={<ArrowUpRight className="size-4" aria-hidden />}>
              See all slang
            </ButtonLink>
          }
        />
      </Reveal>
      <ScrollReveal as="ul" gap={0.06} amount={0.15} className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {popular.map((entry) => (
          <motion.li key={entry.id} variants={fadeUp}>
            <SlangCard entry={entry} />
          </motion.li>
        ))}
      </ScrollReveal>
    </section>
  );
}
