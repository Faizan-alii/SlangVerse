/**
 * Creative spelling: "brooooo", "yessss", "goooood".
 *
 * This is OPTIONAL and OFF by default. Repeated letters are often deliberate ("brooo" expresses
 * something "bro" doesn't), and one repeated-letter word can be a different word entirely
 * ("sooo" vs "so"), so the default normalised text keeps them exactly as typed.
 *
 * `collapseRepeatedCharacters` shortens any run longer than `maxRun` to `maxRun` characters:
 *   goooood → good      brooooo → broo (NOT bro)      yessss → yess      cool → cool
 * It never removes the double letters of ordinary words, and it never reduces a run below `maxRun`.
 * Later phases can use it to try an extra lookup, never to overwrite the user's spelling.
 */
export function collapseRepeatedCharacters(input: string, maxRun = 2): string {
  const limit = Math.max(1, Math.floor(maxRun));
  let out = "";
  let last = "";
  let run = 0;
  for (const ch of input) {
    if (ch === last) {
      run++;
    } else {
      last = ch;
      run = 1;
    }
    if (run <= limit) out += ch;
  }
  return out;
}
