import { UserRound } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Reveal } from "../../components/common/Reveal";
import { Badge } from "../../components/ui/Badge";
import { SITE } from "../../data/siteContent";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";

const concepts = [
  { term: "Deterministic Finite Automaton", short: "DFA", body: "A 5-tuple (Q, Σ, δ, q0, F). For every state and symbol there is exactly one next state. SlangVerse builds one from the dictionary: a state for every prefix of a slang expression, over word tokens, with failure links so it can scan a whole sentence." },
  { term: "Regular Expressions", short: "Regex", body: "Compact patterns that describe regular languages, and every regex has an equivalent finite automaton. SlangVerse generates one escaped regex per dictionary expression, bounded by Unicode word edges so “bet” never matches “better”." },
  { term: "Alphabet & Strings", short: "Σ, Σ*", body: "For the recogniser, the alphabet is the set of word tokens in the dictionary plus ⊥, which stands for any other word. A message is a string of tokens that the automaton reads left to right. The DFA Lab also shows letter-level automata over the letters of one word." },
  { term: "Transition Function", short: "δ", body: "δ(q, a) gives the next state. The DFA Lab shows δ as a table and as a diagram, and plays every transition taken while reading an input." },
];

const stack = [
  { name: "React 19", role: "UI framework" },
  { name: "TypeScript", role: "Type safety" },
  { name: "Vite", role: "Dev server & build" },
  { name: "Tailwind CSS 4", role: "Design tokens & styling" },
  { name: "Motion", role: "Animation" },
  { name: "React Router", role: "Navigation" },
  { name: "Lucide", role: "Icons" },
  { name: "SVG", role: "Automata diagrams" },
];

const phases = [
  { phase: "Phase 01", title: "Foundation & UI" },
  { phase: "Phase 02", title: "Slang dictionary" },
  { phase: "Phase 03", title: "Text preprocessing" },
  { phase: "Phase 04", title: "DFA recognition" },
  { phase: "Phase 05", title: "Regex recognition" },
  { phase: "Phase 06", title: "Translation engine" },
  { phase: "Phase 07", title: "Interactive DFA visualizer" },
  { phase: "Phase 08", title: "Quiz & search history" },
  { phase: "Phase 09", title: "Final testing & polish" },
];

export default function AboutPage() {
  useDocumentTitle("About");
  return (
    <>
      <PageHeader
        surface="lavender"
        title="About"
        description="SlangVerse is a slang translator whose recognition layer is built from finite automata and regular expressions."
      />

      <div className="container-page mt-16 space-y-20">
        <Reveal as="section" className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
          <h2 className="text-4xl font-bold sm:text-5xl">Why we built it</h2>
          <div className="space-y-4 text-lg leading-relaxed text-muted">
            <p>
              Internet slang changes faster than any dictionary. Parents, teachers and anyone outside the group chat get left behind. SlangVerse gives them a translator that explains itself.
            </p>
            <p>
              It's also a teaching tool. Recognising a word is exactly what a finite automaton does, so SlangVerse turns automata ideas, like states, transitions and accepting paths, into something you can see and play with.
            </p>
          </div>
        </Reveal>

        <section aria-labelledby="concepts-title">
          <Reveal>
            <h2 id="concepts-title" className="text-4xl font-bold sm:text-5xl">
              The automata behind it
            </h2>
          </Reveal>
          <dl className="mt-8 grid gap-4 md:grid-cols-2">
            {concepts.map((concept, i) => (
              <Reveal key={concept.term} delay={(i % 2) * 0.06} className="rounded-card border-2 border-ink bg-white p-6">
                <dt className="flex items-baseline justify-between gap-3">
                  <span className="font-display text-xl font-bold">{concept.term}</span>
                  <span className="font-poster text-3xl tracking-wide text-violet-deep">{concept.short}</span>
                </dt>
                <dd className="mt-2 leading-relaxed text-muted">{concept.body}</dd>
              </Reveal>
            ))}
          </dl>
        </section>

        <section aria-labelledby="stack-title" className="grid gap-8 lg:grid-cols-2">
          <Reveal>
            <h2 id="stack-title" className="text-4xl font-bold sm:text-5xl">
              Tech stack
            </h2>
            <ul className="mt-8 grid grid-cols-2 gap-3">
              {stack.map((tech) => (
                <li key={tech.name} className="rounded-2xl border-2 border-ink bg-white px-4 py-3">
                  <p className="font-display font-bold">{tech.name}</p>
                  <p className="text-sm text-muted">{tech.role}</p>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={0.08}>
            <h2 className="text-4xl font-bold sm:text-5xl">Project phases</h2>
            <ol className="mt-8 divide-y-2 divide-line rounded-card border-2 border-ink bg-white">
              {phases.map((item) => (
                <li key={item.phase} className="flex items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="text-sm text-muted">{item.phase}</p>
                    <p className="font-display text-lg font-bold">{item.title}</p>
                  </div>
                  <Badge tone="mint">Complete</Badge>
                </li>
              ))}
            </ol>
          </Reveal>
        </section>

        {SITE.team.length > 0 ? (
          <section aria-labelledby="team-title">
            <Reveal>
              <h2 id="team-title" className="text-4xl font-bold sm:text-5xl">
                The team
              </h2>
            </Reveal>
            <ul className="mt-8 grid gap-4 sm:grid-cols-3">
              {SITE.team.map((member, i) => (
                <Reveal as="li" key={member.name} delay={i * 0.06} className="flex items-center gap-4 rounded-card border-2 border-ink bg-white p-5">
                  <span className="flex size-14 items-center justify-center rounded-full border-2 border-ink bg-lavender">
                    <UserRound className="size-6" aria-hidden />
                  </span>
                  <div>
                    <p className="font-display text-lg font-bold">{member.name}</p>
                    <p className="text-sm text-muted">{member.role}</p>
                  </div>
                </Reveal>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  );
}
