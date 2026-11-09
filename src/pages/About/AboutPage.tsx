import { UserRound } from "lucide-react";
import { PageHeader } from "../../components/layout/PageHeader";
import { Reveal } from "../../components/common/Reveal";
import { Badge } from "../../components/ui/Badge";
import { SITE } from "../../data/siteContent";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";

const concepts = [
  { term: "Deterministic Finite Automaton", short: "DFA", body: "A 5-tuple (Q, Σ, δ, q0, F). For every state and symbol there is exactly one next state. Each slang term is recognised by a path ending in an accepting state." },
  { term: "Regular Expressions", short: "Regex", body: "Compact patterns that describe regular languages, used to match spelling variants such as “sooo” or “no-cap”. Every regex has an equivalent finite automaton." },
  { term: "Alphabet & Strings", short: "Σ, Σ*", body: "The input alphabet is lowercase letters, digits, space and apostrophe. A user's message is a string over Σ that the automaton reads left to right." },
  { term: "Transition Function", short: "δ", body: "δ(q, a) gives the next state. The DFA Lab will visualise every transition taken while reading an input." },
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

const roadmap = [
  { phase: "Phase 01", title: "Foundation & UI", status: "Current" },
  { phase: "Phase 02", title: "DFA engine & simulator", status: "Planned" },
  { phase: "Phase 03", title: "Regex variant matching", status: "Planned" },
  { phase: "Phase 04", title: "Transition visualisation", status: "Planned" },
  { phase: "Phase 05", title: "Quiz logic & history", status: "Planned" },
];

const team = ["Member 1", "Member 2", "Member 3"];

export default function AboutPage() {
  useDocumentTitle("About");
  return (
    <>
      <PageHeader
        surface="lavender"
        title="About"
        description={`SlangVerse is a ${SITE.course} semester project: a slang translator whose recognition layer is built from finite automata and regular expressions.`}
      />

      <div className="container-page mt-16 space-y-20">
        <Reveal as="section" className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
          <h2 className="text-4xl font-bold sm:text-5xl">Why we built it</h2>
          <div className="space-y-4 text-lg leading-relaxed text-muted">
            <p>
              Internet slang changes faster than any dictionary. Parents, teachers and anyone outside the group chat get left behind. SlangVerse gives them a translator that explains itself.
            </p>
            <p>
              It's also a teaching tool. Recognising a word is exactly what a finite automaton does, so the project turns abstract TOA ideas, like states, transitions and accepting paths, into something you can see and play with.
            </p>
          </div>
        </Reveal>

        <section aria-labelledby="concepts-title">
          <Reveal>
            <h2 id="concepts-title" className="text-4xl font-bold sm:text-5xl">
              TOA concepts used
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
            <h2 className="text-4xl font-bold sm:text-5xl">Roadmap</h2>
            <ol className="mt-8 divide-y-2 divide-line rounded-card border-2 border-ink bg-white">
              {roadmap.map((item) => (
                <li key={item.phase} className="flex items-center justify-between gap-3 px-5 py-4">
                  <div>
                    <p className="text-sm text-muted">{item.phase}</p>
                    <p className="font-display text-lg font-bold">{item.title}</p>
                  </div>
                  <Badge tone={item.status === "Current" ? "mint" : "neutral"}>{item.status}</Badge>
                </li>
              ))}
            </ol>
          </Reveal>
        </section>

        <section aria-labelledby="team-title">
          <Reveal>
            <h2 id="team-title" className="text-4xl font-bold sm:text-5xl">
              The team
            </h2>
            <p className="mt-3 text-muted">
              {SITE.team} · {SITE.institution} · Supervised by {SITE.instructor}
            </p>
          </Reveal>
          <ul className="mt-8 grid gap-4 sm:grid-cols-3">
            {team.map((member, i) => (
              <Reveal as="li" key={member} delay={i * 0.06} className="flex items-center gap-4 rounded-card border-2 border-ink bg-white p-5">
                <span className="flex size-14 items-center justify-center rounded-full border-2 border-ink bg-lavender">
                  <UserRound className="size-6" aria-hidden />
                </span>
                <div>
                  <p className="font-display text-lg font-bold">[{member}]</p>
                  <p className="text-sm text-muted">[Role] · [Roll number]</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
