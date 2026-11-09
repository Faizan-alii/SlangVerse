import type { ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router";
import { ArrowLeft, ExternalLink, Quote, ShieldAlert } from "lucide-react";
import { useDictionary } from "../../hooks/useDictionary";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { getCategory } from "../../data/slang/slang.categories";
import type { SlangEntry } from "../../data/slang/slang.types";
import { compactText } from "../../services/slang/slangNormalizer";
import type { Dictionary } from "../../services/slang/slangRepository";
import { Badge } from "../../components/ui/Badge";
import { ButtonLink } from "../../components/ui/Button";
import { categoryTone, OFFENSIVENESS_LABELS, STATUS_LABELS, VERIFICATION_LABELS } from "../../components/dictionary/dictionaryLabels";
import { MATURE_LEVELS } from "../../services/slang/slangFilters";

export default function SlangDetailPage() {
  const { entryId = "" } = useParams();
  const location = useLocation();
  const state = useDictionary();
  const entry = state.status === "ready" ? state.dictionary.byId.get(entryId) : undefined;
  useDocumentTitle(entry ? `${entry.term} meaning` : "Dictionary");

  const from = (location.state as { from?: string } | null)?.from ?? "";
  const back = (
    <Link to={`/dictionary${from}`} className="inline-flex items-center gap-2 rounded-full font-display text-sm font-bold text-ink/70 hover:text-ink">
      <ArrowLeft className="size-4" aria-hidden /> Back to dictionary
    </Link>
  );

  if (state.status === "loading") {
    return (
      <div className="container-page pt-6" aria-busy="true" aria-label="Loading entry">
        {back}
        <div className="mt-6 h-64 animate-pulse rounded-panel bg-line" />
      </div>
    );
  }

  if (state.status === "error" || !entry) {
    return (
      <div className="container-page flex min-h-[50vh] flex-col items-start justify-center pt-6">
        {back}
        <h1 className="mt-6 font-poster text-6xl leading-none tracking-wide">Term not found.</h1>
        <p className="mt-3 max-w-md text-lg text-muted">
          {state.status === "error" ? state.message : `There's no entry called “${entryId}”. It may have been renamed or merged.`}
        </p>
        <ButtonLink to="/dictionary" className="mt-6">
          Browse the dictionary
        </ButtonLink>
      </div>
    );
  }

  return <EntryView entry={entry} dictionary={state.dictionary} back={back} />;
}

function EntryView({ entry, dictionary, back }: { entry: SlangEntry; dictionary: Dictionary; back: ReactNode }) {
  const mature = MATURE_LEVELS.has(entry.offensiveness);
  const verification = VERIFICATION_LABELS[entry.verification];
  const related = entry.synonyms.map((s) => ({ label: s, entry: findByTerm(dictionary, s) }));
  const otherCategories = entry.categories.slice(1);

  return (
    <article className="container-page pt-6">
      {back}

      <header className="mt-5 rounded-panel border-2 border-ink bg-lavender px-6 py-10 sm:px-10 sm:py-12">
        <div className="flex flex-wrap gap-2">
          <Badge tone={categoryTone(entry.category)}>{getCategory(entry.category).label}</Badge>
          <Badge tone="neutral">{entry.partOfSpeech}</Badge>
          {entry.status !== "current" ? <Badge tone="neutral">{STATUS_LABELS[entry.status]}</Badge> : null}
          <Badge tone={verification.tone}>{verification.label}</Badge>
        </div>
        <h1 className="mt-5 font-poster text-[clamp(3.5rem,12vw,8rem)] leading-[0.88] font-normal tracking-wide [overflow-wrap:anywhere]">{entry.term}</h1>
        {entry.standsFor ? <p className="mt-2 font-display text-lg font-semibold text-ink/70">Stands for “{entry.standsFor}”</p> : null}
        {entry.pronunciation ? <p className="mt-1 text-ink/70">/{entry.pronunciation}/</p> : null}
        <p className="mt-5 max-w-2xl font-display text-2xl leading-snug font-bold sm:text-3xl">{entry.meaning}</p>
      </header>

      {mature ? (
        <div role="note" className="mt-4 flex gap-3 rounded-card border-2 border-ink bg-coral/20 p-5">
          <ShieldAlert className="mt-0.5 size-6 shrink-0 text-coral-deep" aria-hidden />
          <div>
            <p className="font-display font-bold">Content note: {OFFENSIVENESS_LABELS[entry.offensiveness].toLowerCase()} language</p>
            <p className="mt-1 text-sm leading-relaxed text-ink/80">
              Included so people can understand it when they see it. {entry.offensiveness === "offensive" ? "It's used to insult or demean people; we don't recommend using it." : "Not appropriate in most settings."}
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="flex flex-col gap-4">
          <Panel title={entry.senses.length > 1 ? `${entry.senses.length} meanings` : "Meaning"}>
            <ol className="flex flex-col gap-6">
              {entry.senses.map((sense, i) => (
                <li key={i} className="flex gap-4">
                  {entry.senses.length > 1 ? <span className="font-poster text-3xl leading-none text-ink/25">{i + 1}</span> : null}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-lg font-bold">{sense.meaning}</p>
                      {sense.context ? <Badge tone="neutral">{sense.context}</Badge> : null}
                      {sense.partOfSpeech && sense.partOfSpeech !== entry.partOfSpeech ? <Badge tone="neutral">{sense.partOfSpeech}</Badge> : null}
                    </div>
                    {sense.definition ? <p className="mt-1 leading-relaxed text-muted">{sense.definition}</p> : null}
                    {sense.examples.length > 0 ? (
                      <ul className="mt-3 flex flex-col gap-2">
                        {sense.examples.map((ex) => (
                          <li key={ex} className="flex gap-2 rounded-2xl bg-paper px-4 py-3 text-ink/85">
                            <Quote className="mt-0.5 size-4 shrink-0 text-violet" aria-hidden />
                            <span>{ex}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          </Panel>

          {entry.usageContext || entry.origin ? (
            <Panel title="Context">
              {entry.usageContext ? <p className="leading-relaxed">{entry.usageContext}</p> : null}
              {entry.origin ? (
                <div className={entry.usageContext ? "mt-4" : ""}>
                  <h3 className="font-display text-sm font-bold text-muted">Origin</h3>
                  <p className="mt-1 leading-relaxed">{entry.origin}</p>
                </div>
              ) : null}
            </Panel>
          ) : null}
        </div>

        <div className="flex flex-col gap-4">
          <Panel title="At a glance">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-sm">
              <Fact label="Region" value={entry.region.join(", ")} />
              {entry.platform.length ? <Fact label="Platform" value={entry.platform.join(", ")} /> : null}
              <Fact label="Formality" value={entry.formality.replace("-", " ")} />
              {entry.tone.length ? <Fact label="Tone" value={entry.tone.join(", ")} /> : null}
              <Fact label="Content" value={OFFENSIVENESS_LABELS[entry.offensiveness]} />
              <Fact label="Status" value={STATUS_LABELS[entry.status]} />
              {otherCategories.length ? <Fact label="Also in" value={otherCategories.map((c) => getCategory(c).label).join(", ")} /> : null}
            </dl>
          </Panel>

          {entry.alternativeSpellings.length || entry.abbreviations.length || related.length ? (
            <Panel title="Related">
              {entry.alternativeSpellings.length ? <TagRow label="Also spelled" items={entry.alternativeSpellings} /> : null}
              {entry.abbreviations.length ? <TagRow label="Abbreviations" items={entry.abbreviations} /> : null}
              {related.length ? (
                <div className="mt-3 first:mt-0">
                  <p className="text-sm text-muted">Similar slang</p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {related.map(({ label, entry: target }) =>
                      target ? (
                        <Link key={label} to={`/dictionary/${target.id}`} className="rounded-full border-2 border-ink bg-white px-3 py-1 font-display text-sm font-bold hover:bg-lavender">
                          {label}
                        </Link>
                      ) : (
                        <span key={label} className="rounded-full border-2 border-line px-3 py-1 font-display text-sm font-bold text-ink/70">
                          {label}
                        </span>
                      ),
                    )}
                  </div>
                </div>
              ) : null}
            </Panel>
          ) : null}

          <Panel title="Sources">
            <p className="text-sm leading-relaxed text-muted">{verification.help}</p>
            {entry.sources.length ? (
              <ul className="mt-3 flex flex-col gap-2">
                {entry.sources.map((s) => (
                  <li key={s.url ?? s.name} className="text-sm">
                    {s.url ? (
                      <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-violet-deep underline-offset-4 hover:underline">
                        {s.name} <ExternalLink className="size-3.5" aria-hidden />
                      </a>
                    ) : (
                      <span className="font-semibold">{s.name}</span>
                    )}
                    {s.note ? <span className="block text-muted">{s.note}</span> : null}
                    {s.license ? <span className="block text-muted">Licence: {s.license}</span> : null}
                  </li>
                ))}
              </ul>
            ) : null}
            {entry.lastVerified ? <p className="mt-3 text-xs text-muted">Last checked {entry.lastVerified}</p> : null}
          </Panel>
        </div>
      </div>
    </article>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
      <h2 className="mb-4 text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium first-letter:uppercase">{value}</dd>
    </>
  );
}

function TagRow({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="mt-3 first:mt-0">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display font-bold">{items.join(" · ")}</p>
    </div>
  );
}

function findByTerm(dictionary: Dictionary, term: string): SlangEntry | undefined {
  const target = compactText(term);
  return dictionary.entries.find((e) => compactText(e.term) === target);
}
