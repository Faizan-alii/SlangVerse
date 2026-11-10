import { Link } from "react-router";
import { ShieldAlert } from "lucide-react";
import type { RegexExecutionResult, RegexMatch } from "../../regex";
import type { Dictionary } from "../../services/slang/slangDictionary";
import { getCategory } from "../../data/slang/slang.categories";
import { MATURE_LEVELS } from "../../services/slang/slangFilters";
import { Badge } from "../ui/Badge";
import { categoryTone } from "../dictionary/dictionaryLabels";

interface RegexMatchListProps {
  execution: RegexExecutionResult;
  dictionary: Dictionary;
}

function range(start: number, end: number) {
  return start === end ? String(start) : `${start}–${end}`;
}

/** What the regex engine recognised, with each entry's meaning looked up in the dictionary (the registry stores only ids). */
export function RegexMatchList({ execution, dictionary }: RegexMatchListProps) {
  if (execution.matches.length === 0) return null;
  return (
    <ol aria-label="Recognized slang" className="flex flex-col gap-3">
      {execution.matches.map((match, i) => (
        <li key={`${match.normalizedStart}-${match.patternId}-${i}`} className="rounded-2xl border-2 border-ink bg-white p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p className="font-poster text-3xl leading-none tracking-wide [overflow-wrap:anywhere]">{match.matchedText}</p>
            <p className="text-xs text-muted tabular-nums">
              {match.originalStart === undefined || match.originalEnd === undefined
                ? "original position unavailable"
                : `tokens ${range(match.startTokenIndex, match.endTokenIndex)} · chars [${match.originalStart}, ${match.originalEnd})`}{" "}
              · {match.patternId}
            </p>
          </div>
          <ul className="mt-3 flex flex-col gap-2">
            {match.dictionaryEntryIds.map((id) => (
              <EntryLine key={id} id={id} match={match} dictionary={dictionary} />
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

function EntryLine({ id, match, dictionary }: { id: string; match: RegexMatch; dictionary: Dictionary }) {
  const entry = dictionary.byId.get(id);
  if (!entry) return <li className="text-sm text-coral-deep">Entry “{id}” is no longer in the dictionary.</li>;
  const source = match.sources.find((s) => s.entryId === id);
  const mature = MATURE_LEVELS.has(entry.offensiveness);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl bg-paper px-3 py-2">
      <Link to={`/dictionary/${entry.id}`} className="font-display font-bold underline-offset-4 hover:underline">
        {entry.term}
      </Link>
      <Badge tone={categoryTone(entry.category)}>{getCategory(entry.category).label}</Badge>
      {source && source.kind !== "term" ? <Badge tone="neutral">{source.kind === "alternative-spelling" ? "alternative spelling" : "abbreviation"}</Badge> : null}
      {mature ? (
        <Badge tone="coral">
          <ShieldAlert className="size-3.5" aria-hidden />
          {entry.offensiveness}
        </Badge>
      ) : null}
      {entry.senses.length > 1 ? <Badge tone="neutral">{entry.senses.length} meanings</Badge> : null}
      <span className="basis-full text-sm text-muted sm:basis-auto sm:flex-1">{entry.offensiveness === "offensive" ? "Offensive term. Open the entry for context." : entry.meaning}</span>
    </li>
  );
}
