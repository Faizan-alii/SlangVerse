import { ArrowUpRight } from "lucide-react";
import { SectionHeading } from "../../components/ui/SectionHeading";
import { ButtonLink } from "../../components/ui/Button";
import { TranslatorPanel } from "../../components/translator/TranslatorPanel";
import { Reveal } from "../../components/common/Reveal";

export function TranslatorPreviewSection() {
  return (
    <section aria-labelledby="preview-title" className="container-page py-16 lg:py-24">
      <Reveal>
        <SectionHeading
          id="preview-title"
          index="01 — Translator"
          title="Paste the slang. Get the sentence."
          description="Drop in a message you didn't get and see it in plain English. This preview runs on sample phrases."
          action={
            <ButtonLink to="/translator" variant="outline" icon={<ArrowUpRight className="size-4" aria-hidden />}>
              Open full translator
            </ButtonLink>
          }
        />
      </Reveal>
      <Reveal delay={0.1} className="mt-10">
        <TranslatorPanel variant="compact" />
      </Reveal>
    </section>
  );
}
