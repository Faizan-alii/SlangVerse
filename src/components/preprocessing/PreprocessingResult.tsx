import { useId, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import type { PreprocessingResult as Result, PreprocessingStatus, TokenDetail } from "../../preprocessing";
import { Badge, type BadgeTone } from "../ui/Badge";

const STATUS_TONE: Record<PreprocessingStatus, BadgeTone> = { SUCCESS: "mint", EMPTY_INPUT: "neutral", INVALID_INPUT: "coral" };
const STATUS_LABEL: Record<PreprocessingStatus, string> = { SUCCESS: "Success", EMPTY_INPUT: "Empty input", INVALID_INPUT: "Invalid input" };

interface PreprocessingResultProps {
  result: Result;
}

/**
 * Shows exactly what the Phase 03 preprocessing engine returned. Nothing here is recognition:
 * it does not know what any word means.
 */
export function PreprocessingResult({ result }: PreprocessingResultProps) {
  const headingId = useId();
  const { statistics: stats } = result;

  return (
    <section aria-labelledby={headingId} className="rounded-panel border-2 border-ink bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={headingId} className="text-xl font-bold">
          Text preprocessing
        </h2>
        <Badge tone={STATUS_TONE[result.status]}>{STATUS_LABEL[result.status]}</Badge>
      </div>
      <p className="mt-1 text-sm text-muted">How SlangVerse cleans and splits your text before recognition (Phase 03). Meaning is not decoded here.</p>

      {result.warnings.length > 0 ? (
        <ul className="mt-4 flex flex-col gap-2" aria-label="Preprocessing warnings">
          {result.warnings.map((warning) => (
            <li key={warning} className="flex items-start gap-2 rounded-2xl bg-coral/15 px-3.5 py-2.5 text-sm leading-snug text-coral-deep">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{warning}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {result.status === "SUCCESS" ? (
        <>
          <dl className="mt-5 grid gap-4 md:grid-cols-2">
            <Field label="Original">
              <HighlightedOriginal text={result.originalText} tokens={result.tokenDetails} />
            </Field>
            <Field label="Normalized">
              <p className="font-display text-lg leading-snug font-semibold [overflow-wrap:anywhere]">{result.normalizedText || "—"}</p>
            </Field>
          </dl>

          <div className="mt-5">
            <h3 className="font-display text-sm font-bold text-muted">Tokens</h3>
            {result.tokens.length > 0 ? (
              <ol className="mt-2 flex flex-wrap gap-2" aria-label="Tokens">
                {result.tokenDetails.map((token) => (
                  <li key={token.tokenIndex} className="inline-flex max-w-full items-center gap-1.5 rounded-3xl border-2 border-ink bg-lavender px-3 py-1 font-display text-sm font-bold">
                    <span className="text-xs font-semibold text-muted tabular-nums">{token.tokenIndex}</span>
                    <span className="min-w-0 [overflow-wrap:anywhere]">{token.normalizedValue}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-sm text-muted">No tokens.</p>
            )}
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
            <Stat label="Tokens" value={stats.totalTokens} />
            <Stat label="Unique tokens" value={stats.uniqueTokens} />
            <Stat label="Punctuation" value={stats.punctuationCount} />
            <Stat label="Emoji" value={stats.emojiCount} />
            <Stat label="Original characters" value={stats.originalCharacterCount} />
            <Stat label="Normalized characters" value={stats.normalizedCharacterCount} />
          </dl>

          {result.tokenDetails.length > 0 ? (
            <details className="mt-5 group">
              <summary className="cursor-pointer font-display text-sm font-bold text-violet-deep underline-offset-4 hover:underline">Token positions</summary>
              <div className="mt-3 overflow-x-auto rounded-2xl border-2 border-line">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead className="bg-paper text-muted">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-semibold">#</th>
                      <th scope="col" className="px-3 py-2 font-semibold">As typed</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Normalized</th>
                      <th scope="col" className="px-3 py-2 font-semibold">Original range</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.tokenDetails.map((token) => (
                      <tr key={token.tokenIndex} className="border-t border-line">
                        <td className="px-3 py-2 tabular-nums">{token.tokenIndex}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{token.value}</td>
                        <td className="px-3 py-2 font-semibold">{token.normalizedValue}</td>
                        <td className="px-3 py-2 tabular-nums">
                          [{token.originalStart}, {token.originalEnd})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-muted">Offsets count UTF-16 code units from 0 in your original text; the end is exclusive.</p>
            </details>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl bg-paper px-4 py-3">
      <dt className="font-display text-sm font-bold text-muted">{label}</dt>
      <dd className="mt-1 min-w-0">{children}</dd>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-paper px-3 py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="font-display text-xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}

/** The original text, unchanged, with each token's exact range marked. Proves the positions line up. */
function HighlightedOriginal({ text, tokens }: { text: string; tokens: TokenDetail[] }) {
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const token of tokens) {
    if (token.originalStart > cursor) parts.push(text.slice(cursor, token.originalStart));
    parts.push(
      <mark key={token.tokenIndex} className="rounded-md bg-lavender px-0.5 text-ink">
        {text.slice(token.originalStart, token.originalEnd)}
      </mark>,
    );
    cursor = token.originalEnd;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return <p className="font-display text-lg leading-snug font-semibold whitespace-pre-wrap [overflow-wrap:anywhere]">{parts}</p>;
}
