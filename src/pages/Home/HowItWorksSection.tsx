import type { LucideIcon } from "lucide-react";
import { BookOpenCheck, Keyboard, ScanSearch } from "lucide-react";
import { SectionHeading } from "../../components/ui/SectionHeading";
import { Reveal } from "../../components/common/Reveal";

interface Step {
  title: string;
  body: string;
  icon: LucideIcon;
}

const steps: Step[] = [
  { title: "Enter your slang", body: "Paste a message, a caption or a single word you can't decode.", icon: Keyboard },
  { title: "Let SlangVerse decode it", body: "Each word is read by an automaton that knows what slang looks like.", icon: ScanSearch },
  { title: "Understand the meaning", body: "Get plain English plus a breakdown of every term it spotted.", icon: BookOpenCheck },
];

export function HowItWorksSection() {
  return (
    <section aria-labelledby="how-title" className="container-page py-16 lg:py-24">
      <Reveal>
        <SectionHeading id="how-title" index="03 — How it works" title="Three steps. Zero confusion." />
      </Reveal>
      <ol className="mt-10 grid gap-4 md:grid-cols-3">
        {steps.map((step, i) => (
          <Reveal as="li" key={step.title} delay={i * 0.08} className="relative rounded-card border-2 border-ink bg-white p-6 sm:p-7">
            <div className="flex items-center justify-between">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-lavender">
                <step.icon className="size-6 text-violet-deep" aria-hidden />
              </span>
              <span className="font-poster text-5xl leading-none text-ink/15" aria-hidden>
                0{i + 1}
              </span>
            </div>
            <h3 className="mt-8 text-2xl font-bold">{step.title}</h3>
            <p className="mt-2 leading-relaxed text-muted">{step.body}</p>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}
