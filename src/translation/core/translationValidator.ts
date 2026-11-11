/**
 * Translation validation. Checks that a result is internally consistent and safe to show. Never throws: every check
 * is isolated, and a problem becomes a reported entry.
 *
 * Checks: the original text is the input, selected spans are inside the text, ordered and non-overlapping,
 * `matchedText` is the original slice, the translated text equals the original rewritten with the reported
 * replacements, each replacement sits where `translatedStart`/`translatedEnd` say, no replacement is empty,
 * and the summary counts agree with the lists.
 */
import type { TranslationResult, TranslationValidationReport, ValidationProblem } from "../types.ts";
import { rewriteByPosition } from "../utils/textReplacement.ts";

export function validateTranslation(result: TranslationResult, input: string): TranslationValidationReport {
  const problems: ValidationProblem[] = [];
  const check = (name: string, body: () => string[]) => {
    try {
      for (const message of body().slice(0, 10)) problems.push({ check: name, message });
    } catch (error) {
      problems.push({ check: name, message: `check crashed: ${error instanceof Error ? error.message : String(error)}` });
    }
  };

  check("original unchanged", () => (result.originalText === input ? [] : ["originalText differs from the input"]));

  check("spans", () => {
    const out: string[] = [];
    let previousEnd = -1;
    for (const m of result.matches) {
      if (!Number.isInteger(m.originalStart) || !Number.isInteger(m.originalEnd) || m.originalStart < 0 || m.originalEnd <= m.originalStart || m.originalEnd > input.length) {
        out.push(`${m.matchId}: span [${m.originalStart}, ${m.originalEnd}) is outside the text`);
        continue;
      }
      if (m.originalStart < previousEnd) out.push(`${m.matchId}: overlaps the previous span or is out of order`);
      previousEnd = Math.max(previousEnd, m.originalEnd);
      if (input.slice(m.originalStart, m.originalEnd) !== m.matchedText) out.push(`${m.matchId}: matchedText is not the original slice`);
      if (m.dictionaryEntryIds.length === 0) out.push(`${m.matchId}: no dictionary entry id`);
    }
    return out;
  });

  check("translated text", () => {
    const replaced = result.matches.filter((m) => m.replacementText !== null);
    if (result.matches.some((m) => m.originalStart < 0 || m.originalEnd > input.length)) return []; // reported by "spans"
    const rebuilt = rewriteByPosition(
      input,
      replaced.map((m) => ({ start: m.originalStart, end: m.originalEnd, text: m.replacementText! })),
    );
    const out: string[] = [];
    if (rebuilt.text !== result.translatedText) out.push("translatedText is not the original rewritten with the reported replacements");
    replaced.forEach((m, i) => {
      if (m.replacementText === "") out.push(`${m.matchId}: empty replacement`);
      const spot = rebuilt.placed[i]!;
      if (m.translatedStart !== spot.start || m.translatedEnd !== spot.end) out.push(`${m.matchId}: translated position does not match`);
      else if (result.translatedText.slice(spot.start, spot.end) !== m.replacementText) out.push(`${m.matchId}: translated slice differs from the replacement`);
    });
    if (replaced.length === 0 && result.translatedText !== input) out.push("nothing was replaced but the text changed");
    return out;
  });

  check("counts", () => {
    const out: string[] = [];
    const s = result.processingSummary;
    if (result.totalSlangOccurrences !== result.matches.length) out.push("totalSlangOccurrences differs from matches.length");
    if (s.totalMatches !== result.matches.length) out.push("summary.totalMatches differs from matches.length");
    if (s.replacedMatches !== result.matches.filter((m) => m.replacementText !== null).length) out.push("summary.replacedMatches is wrong");
    if (s.suppressedMatches !== result.suppressedMatches.length) out.push("summary.suppressedMatches is wrong");
    if (s.reconciledMatches !== result.matches.length + result.suppressedMatches.length) out.push("reconciled matches are not selected + suppressed");
    if (s.confirmedByBoth !== result.agreement.both) out.push("confirmedByBoth differs from agreement.both");
    return out;
  });

  return { valid: problems.length === 0, problems };
}
