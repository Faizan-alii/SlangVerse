/**
 * Small text helpers used to build answer options and to keep distractors clearly different from the correct answer.
 */

const STOPWORDS = new Set(
  "a an the and or but of to in on at for with from by as is are was were be been being it its this that these those you your yours they them their he she his her we us our i me my not no so very more most much many too also just than then there here out up down off over into onto about like when what who whom which how why can could may might will would should do does did done have has had".split(" "),
);

/** The first clause of a dictionary meaning, as short answer text: "Charm; the ability to …" → "Charm". */
export function shortGloss(meaning: string): string {
  let text = meaning.replace(/\s*\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
  text = text.split(";")[0]!.trim();
  const sentenceEnd = text.search(/[.!?](\s|$)/);
  if (sentenceEnd > 0) text = text.slice(0, sentenceEnd);
  if (text.length > 72) {
    const comma = text.indexOf(", ");
    if (comma >= 14) text = text.slice(0, comma);
  }
  text = text.replace(/[\s.,:;!?]+$/g, "").trim();
  return text === "" ? "" : text[0]!.toUpperCase() + text.slice(1);
}

/** Light stemming: enough to treat "charming" and "charm", or "accepting" and "acceptance", as the same idea. */
function stem(word: string): string {
  let w = word;
  if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith("ly")) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith("es")) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("s")) w = w.slice(0, -1);
  return w.length > 5 ? w.slice(0, 5) : w;
}

/**
 * Groups of everyday English words that mean nearly the same thing. Two answers that use words from the same group
 * ("Amazing" and "Excellent") could both be defended, so they count as overlapping. These are plain English
 * synonyms, not slang meanings: no slang meaning is stored here.
 */
const CONCEPT_CLUSTERS: readonly string[][] = [
  "amazing awesome great excellent good fantastic impressive cool brilliant superb outstanding best incredible wonderful terrific stylish admired".split(" "),
  "bad terrible awful poor lame horrible worst trash garbage disappointing uncool".split(" "),
  "mediocre average ordinary unimpressive underwhelming boring bland".split(" "),
  "crazy wild insane unbelievable absurd bizarre intense extreme outrageous".split(" "),
  "friend buddy pal mate homie bestie companion bro brother sibling".split(" "),
  "angry mad upset annoyed furious irritated aggressive hostile".split(" "),
  "okay fine alright agreed agree acceptable sure understood".split(" "),
  "true truth honest genuine sincere truthful serious relatable".split(" "),
  "lie fake false untrue deceive deceptive exaggeration".split(" "),
  "very extremely really super totally completely absolutely quite".split(" "),
  "laugh funny hilarious humorous joke kidding laughing".split(" "),
  "shocked surprised astonished amazed stunned".split(" "),
  "sad unhappy depressed hurt disappointed crying".split(" "),
  "love romantic crush attraction attracted affection".split(" "),
  "beautiful pretty attractive gorgeous handsome stunning".split(" "),
  "money cash rich wealthy expensive".split(" "),
  "tired exhausted sleepy".split(" "),
  "quickly fast immediately instantly rapid".split(" "),
  "ignore ignoring ghost ghosting avoid snub".split(" "),
  "insult mock mocking tease roast criticize".split(" "),
  "win winning success succeed victory".split(" "),
  "drunk high intoxicated".split(" "),
  "acceptance accepting accept resign resigned shrug".split(" "),
];

const CLUSTER_OF = new Map<string, string>();
{
  CONCEPT_CLUSTERS.forEach((cluster, i) => {
    for (const word of cluster) if (!CLUSTER_OF.has(stem(word))) CLUSTER_OF.set(stem(word), `#${i}`);
  });
}

/** The meaningful words of a text (lowercase, no stop words, stemmed, synonyms folded into one concept). */
export function contentWords(text: string): Set<string> {
  const words = new Set<string>();
  for (const raw of text.toLowerCase().split(/[^\p{L}\p{N}']+/u)) {
    const word = raw.replace(/'s$/, "");
    if (word.length >= 3 && !STOPWORDS.has(word)) {
      const stemmed = stem(word);
      words.add(CLUSTER_OF.get(stemmed) ?? stemmed);
    }
  }
  return words;
}

export function sharesWord(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  for (const w of small) if (large.has(w)) return true;
  return false;
}

/** Levenshtein distance with an early exit once it must exceed `limit`. */
export function editDistance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const value = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + cost);
      current.push(value);
      if (value < rowMin) rowMin = value;
    }
    if (rowMin > limit) return limit + 1;
    previous = current;
  }
  return previous[b.length]!;
}

/** Capitalise the first letter only. */
export function capitalize(text: string): string {
  return text === "" ? text : text[0]!.toUpperCase() + text.slice(1);
}
