/**
 * Case normalisation: lowercase using `toLowerCase()`, which is locale-independent.
 * (`toLocaleLowerCase()` would give different results on a Turkish device: "I" → "ı".)
 *
 * Applied only to the matching representation. The original text is never lowercased.
 */
export function normalizeCase(input: string): string {
  return input.toLowerCase();
}
