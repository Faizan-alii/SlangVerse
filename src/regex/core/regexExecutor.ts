/**
 * Execution: run the compiled chunks over `PreprocessingResult.normalizedText` and collect raw hits.
 *
 * A hit is `{ start, expression }` where `start` is an offset into the normalised text. The scanner regex matches
 * only at token starts, is zero-width (so overlapping starts are all found), and returns the longest listed pattern
 * that starts there. Shorter patterns that start at the same place are found by re-running the sticky twin on the
 * text with the last token removed, repeatedly. (Any two patterns that match at the same start are token-prefixes
 * of each other, so this finds every one of them.)
 *
 * `lastIndex` is managed by hand: a zero-width match never advances it, so after each hit it is moved to the start
 * of the next token, which guarantees progress. Every regex is reset in `finally`, so no state leaks between requests.
 * The text is only ever matched against; it is never compiled.
 */
import type { CompiledChunk } from "../types.ts";

export interface RawHit {
  /** Offset into the normalised text (UTF-16). */
  start: number;
  /** The matched normalised text, with whitespace runs collapsed to one space. */
  expression: string;
  chunkIndex: number;
}

export interface ScanOutcome {
  hits: RawHit[];
  truncated: boolean;
}

const collapse = (text: string) => text.replace(/\s+/g, " ");

export function scanChunk(chunk: CompiledChunk, text: string, hits: RawHit[], limit: number): boolean {
  const scan = chunk.scan;
  scan.lastIndex = 0;
  let sticky: RegExp | null = null;
  try {
    while (scan.lastIndex <= text.length) {
      const match = scan.exec(text);
      if (!match) break;
      const start = match.index;
      let captured = match[1] ?? "";

      for (;;) {
        if (hits.length >= limit) return true;
        hits.push({ start, expression: collapse(captured), chunkIndex: chunk.index });
        // Shorter patterns starting at the same token: the same text without its last token.
        const lastSpace = captured.search(/\s\S*$/);
        if (lastSpace <= 0) break;
        sticky ??= chunk.sticky();
        sticky.lastIndex = 0;
        const shorter = sticky.exec(captured.slice(0, lastSpace));
        if (!shorter || !shorter[1]) break;
        captured = shorter[1];
      }

      // Move to the next token start (normalised text has single spaces). A zero-width match never advances by itself.
      const next = text.indexOf(" ", start);
      if (next === -1) break;
      scan.lastIndex = next + 1;
    }
  } finally {
    scan.lastIndex = 0;
    if (sticky) sticky.lastIndex = 0;
  }
  return false;
}

/** True when the text contains at least one of the chunk's first tokens (iterates the smaller set). */
function mayMatch(chunk: CompiledChunk, textTokens: ReadonlySet<string>): boolean {
  const [small, large] = chunk.firstTokens.size <= textTokens.size ? [chunk.firstTokens, textTokens] : [textTokens, chunk.firstTokens];
  for (const token of small) if (large.has(token)) return true;
  return false;
}

/**
 * Runs every chunk that could match. A pattern can only match if its first token occurs as a token of the text, so a
 * chunk whose first tokens all differ from the text's tokens is skipped without running its regex. Skipping never
 * changes the result; it only avoids work (the benchmark reports both cases).
 */
export function runChunks(chunks: readonly CompiledChunk[], text: string, limit: number, textTokens?: ReadonlySet<string>): ScanOutcome {
  const hits: RawHit[] = [];
  let truncated = false;
  for (const chunk of chunks) {
    if (textTokens && !mayMatch(chunk, textTokens)) continue;
    if (scanChunk(chunk, text, hits, limit)) {
      truncated = true;
      break;
    }
  }
  return { hits, truncated };
}
