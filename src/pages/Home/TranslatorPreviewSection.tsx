import { ArrowUpRight } from "lucide-react";
import { SectionHeading } from "../../components/ui/SectionHeading";
import { ButtonLink } from "../../components/ui/Button";
import { TranslatorPanel } from "../../components/translator/TranslatorPanel";
import { Reveal } from "../../components/common/Reveal";
import { ScrollReveal } from "../../components/animations/ScrollReveal";

export function TranslatorPreviewSection() {
  // overflow-x-clip: the result panel waits 28px to the right before sliding in; keep that off-page.
  return (
    <section aria-labelledby="preview-title" className="container-page overflow-x-clip py-16 lg:py-24">
      <Reveal>
        <SectionHeading
          id="preview-title"
          index="01 — Translator"
          title="Paste the slang. Get the sentence."
          description="Drop in a message you didn't get and see it in plain English. This preview runs the real translation engine."
          action={
            <ButtonLink to="/translator" variant="outline" icon={<ArrowUpRight className="size-4" aria-hidden />}>
              Open full translator
            </ButtonLink>
          }
        />
      </Reveal>
      {/* Input panel rises, its sample chips follow one by one, the result panel slides in beside it. */}
      <ScrollReveal className="mt-10" gap={0.15} delay={0.05}>
        <TranslatorPanel variant="compact" />
      </ScrollReveal>
    </section>
  );
}
