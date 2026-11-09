export const AUTOMATON_MAX_CHARS = 40;

/**
 * Validates DFA Lab input against the planned alphabet Σ = {a–z, 0–9, space, '}.
 * Returns an error message, or null when the input is acceptable.
 */
export function validateAutomatonInput(text: string): string | null {
  if (!text.trim()) return "Type a word for the automaton to read.";
  if (text.length > AUTOMATON_MAX_CHARS) return `Keep it under ${AUTOMATON_MAX_CHARS} characters.`;
  if (!/^[a-zA-Z0-9' ]+$/.test(text)) return "Only letters, numbers, spaces and apostrophes are in the alphabet.";
  return null;
}
