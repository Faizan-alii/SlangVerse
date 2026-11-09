import { normalizeWhitespace } from "../core/whitespaceNormalizer.ts";

/**
 * Longest input the engine accepts, in UTF-16 code units. Longer input is rejected with a message
 * rather than truncated, because silently dropping text would make later highlighting wrong.
 * (The Translator UI limits typing to 280 characters; this is a safety limit for programmatic use.)
 */
export const MAX_INPUT_LENGTH = 200_000;

export type InputValidation =
  | { kind: "ok"; text: string }
  | { kind: "empty"; text: string }
  | { kind: "invalid"; reason: string };

/** Classifies raw input without throwing, whatever its runtime type. */
export function validateInput(input: unknown): InputValidation {
  if (typeof input !== "string") {
    return { kind: "invalid", reason: `Expected text but received ${input === null ? "null" : typeof input}.` };
  }
  if (input.length > MAX_INPUT_LENGTH) {
    return { kind: "invalid", reason: `Input is ${input.length.toLocaleString("en-US")} characters; the limit is ${MAX_INPUT_LENGTH.toLocaleString("en-US")}.` };
  }
  if (normalizeWhitespace(input) === "") return { kind: "empty", text: input };
  return { kind: "ok", text: input };
}

const UNPAIRED_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

/** True if `text` contains a UTF-16 surrogate that isn't part of a valid pair (malformed text). */
export function hasUnpairedSurrogate(text: string): boolean {
  return UNPAIRED_SURROGATE.test(text);
}
