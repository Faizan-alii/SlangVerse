/**
 * Checks every dictionary term against Wiktionary and writes src/data/slang/verification.json.
 *   npm run verify:dictionary
 *
 * Uses the public MediaWiki API (https://en.wiktionary.org/w/api.php), 50 titles per request,
 * one request at a time with a pause between, as Wikimedia's API etiquette asks.
 * Only the page URL, language names and matched label keywords are stored; no Wiktionary
 * text is copied (Wiktionary content is CC BY-SA 4.0).
 *
 * Status per entry:
 *   corroborated: a page exists and its wikitext carries a slang/informal/internet/regional
 *                 label, or marks the term as an initialism/acronym/abbreviation/clipping.
 *   attested:     a page exists in a relevant language section, but none of those labels were found.
 * Labels are read only from relevant language sections: English, plus Tagalog/Cebuano for Filipino,
 * Hindi/Urdu/Punjabi for South Asian, and Jamaican Creole/Scots for British entries.
 *   unverified:   no page found under the term or its tried variants.
 * This confirms the term is recorded as slang/informal; it does NOT compare meanings.
 */
import { writeFileSync } from "node:fs";
import { readEntryFiles, VERIFICATION_FILE } from "./dictionaryFiles.ts";
import { recordId, validateRecords } from "../src/data/slang/slang.schema.ts";
import type { SlangRecord, VerificationFile, VerificationRecord } from "../src/data/slang/slang.types.ts";

const API = "https://en.wiktionary.org/w/api.php";
const USER_AGENT = "SlangVerse-dictionary-verifier/1.0 (educational open-source project; Node fetch)";
const BATCH = 50;
const PAUSE_MS = 1500;
const MAX_ATTEMPTS = 6;

/** Label keywords that indicate a slang / informal / internet / regional sense. */
const LABEL_PATTERNS: Array<[string, RegExp]> = [
  ["slang", /\bslang\b/i],
  ["Internet", /\bInternet\b/],
  ["informal", /\binformal\b/i],
  ["colloquial", /\bcolloquial\b/i],
  ["text messaging", /text messaging|\bSMS\b/i],
  ["video games", /video games?|\bgaming\b/i],
  ["AAVE", /\bAAVE\b|African-American Vernacular/],
  ["MLE", /\bMLE\b|Multicultural London English/],
  ["neologism", /\bneologism\b/i],
  ["humorous", /\bhumorous\b/i],
  ["vulgar", /\bvulgar\b/i],
  ["derogatory", /\bderogatory\b|\bpejorative\b/i],
  ["regional", /\|\s*(Australia|British|UK|India|Indian English|Pakistan|Philippines|Philippine English|Ireland|Scotland|New Zealand|US|Southern US)\b/],
  ["social media", /social media|Twitter|TikTok|Reddit/i],
  ["cryptocurrency", /cryptocurrenc/i],
  ["programming", /\bprogramming\b|\bcomputing\b|software/i],
  ["fandom", /\bfandom\b|fan fiction|K-pop/i],
  ["LGBTQ", /\bLGBT|ballroom|\bdrag\b/i],
  ["initialism", /\{\{\s*(initialism|acronym|abbreviation|clipping|short for)( of)?\s*\|/i],
];

interface PageResult {
  url: string;
  languages: string[];
  /** Matched label keywords per language section. */
  labelsByLanguage: Map<string, string[]>;
}

/** Wiktionary language sections that count for an entry, by its category. */
function languagesFor(category: string): string[] {
  if (category === "filipino") return ["English", "Tagalog", "Cebuano"];
  if (category === "south-asian") return ["English", "Hindi", "Urdu", "Punjabi"];
  if (category === "british") return ["English", "Jamaican Creole", "Scots"];
  return ["English"];
}

function labelsIn(sectionText: string): string[] {
  const labelTemplates = [...sectionText.matchAll(/\{\{\s*(?:lb|lbl|label|tlb|q|qualifier|i|initialism of|acronym of|abbreviation of|clipping of|short for)\b[^}]*\}\}/gi)]
    .map((m) => m[0])
    .join("\n");
  return LABEL_PATTERNS.filter(([, re]) => re.test(labelTemplates)).map(([name]) => name);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Title variants to try for a term: as written, lowercase, UPPERCASE (short acronyms), spaces kept. */
function variants(record: SlangRecord): string[] {
  const t = record.term.trim();
  const list = [t, t.toLowerCase()];
  if (!t.includes(" ") && t.length <= 6) list.push(t.toUpperCase());
  for (const alt of record.alt ?? []) list.push(alt.trim());
  return [...new Set(list)].filter((v) => v && !/[#<>[\]{}|]/.test(v));
}

/** Splits wikitext into level-2 language sections ("==English==") and finds labels in each. */
function analyse(title: string, wikitext: string): PageResult {
  const headers = [...wikitext.matchAll(/^==\s*([^=]+?)\s*==\s*$/gm)];
  const labelsByLanguage = new Map<string, string[]>();
  headers.forEach((h, i) => {
    const start = h.index! + h[0].length;
    const end = i + 1 < headers.length ? headers[i + 1]!.index! : wikitext.length;
    labelsByLanguage.set(h[1]!, labelsIn(wikitext.slice(start, end)));
  });
  const url = `https://en.wiktionary.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;
  return { url, languages: headers.map((h) => h[1]!), labelsByLanguage };
}

async function fetchBatch(titles: string[]): Promise<Map<string, PageResult>> {
  const params = new URLSearchParams({
    action: "query",
    prop: "revisions",
    rvprop: "content",
    rvslots: "main",
    redirects: "1",
    format: "json",
    formatversion: "2",
    titles: titles.join("|"),
  });
  const res = await fetch(`${API}?${params}`, { headers: { "User-Agent": USER_AGENT, "Api-User-Agent": USER_AGENT } });
  if (res.status === 429 || res.status >= 500) {
    // Honour the server's Retry-After (seconds); otherwise the caller backs off.
    const retryAfter = Number(res.headers.get("retry-after"));
    throw Object.assign(new Error(`HTTP ${res.status}`), { retryAfterMs: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 0 });
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as {
    query?: {
      normalized?: { from: string; to: string }[];
      redirects?: { from: string; to: string }[];
      pages?: { title: string; missing?: boolean; revisions?: { slots: { main: { content: string } } }[] }[];
    };
  };
  const q = json.query ?? {};
  const alias = new Map<string, string>();
  for (const n of [...(q.normalized ?? []), ...(q.redirects ?? [])]) alias.set(n.from, n.to);
  const resolve = (t: string) => {
    let cur = t;
    for (let i = 0; i < 3 && alias.has(cur); i++) cur = alias.get(cur)!;
    return cur;
  };
  const pages = new Map<string, PageResult>();
  for (const p of q.pages ?? []) {
    const content = p.revisions?.[0]?.slots.main.content;
    if (!p.missing && content) pages.set(p.title, analyse(p.title, content));
  }
  const out = new Map<string, PageResult>();
  for (const t of titles) {
    const page = pages.get(resolve(t));
    if (page) out.set(t, page);
  }
  return out;
}

async function main() {
  const { valid } = validateRecords(readEntryFiles());
  const records = valid.map((v) => v.record);
  const categoryOf = new Map(valid.map((v) => [v.record, v.category]));
  const allTitles = [...new Set(records.flatMap(variants))];
  console.log(`Checking ${records.length} entries (${allTitles.length} title variants) against Wiktionary…`);

  const found = new Map<string, PageResult>();
  for (let i = 0; i < allTitles.length; i += BATCH) {
    const batch = allTitles.slice(i, i + BATCH);
    for (let attempt = 1; ; attempt++) {
      try {
        for (const [t, r] of await fetchBatch(batch)) found.set(t, r);
        break;
      } catch (error) {
        if (attempt >= MAX_ATTEMPTS) throw error;
        const wait = Math.max((error as { retryAfterMs?: number }).retryAfterMs ?? 0, 5000 * 2 ** (attempt - 1));
        process.stdout.write(`
  rate limited, waiting ${Math.round(wait / 1000)}s…
`);
        await sleep(wait);
      }
    }
    process.stdout.write(`\r  ${Math.min(i + BATCH, allTitles.length)}/${allTitles.length}`);
    await sleep(PAUSE_MS);
  }
  console.log("");

  const today = new Date().toISOString().slice(0, 10);
  const result: VerificationFile = {};
  const counts = { corroborated: 0, attested: 0, unverified: 0 };
  for (const record of records) {
    // Only language sections relevant to the entry count (e.g. a Polish page doesn't attest English slang).
    const wanted = languagesFor(categoryOf.get(record) ?? "");
    const pages = variants(record)
      .map((v) => found.get(v))
      .filter((p): p is PageResult => p !== undefined && p.languages.some((l) => wanted.includes(l)));
    const labelsOf = (p: PageResult) => [...new Set(wanted.flatMap((l) => p.labelsByLanguage.get(l) ?? []))];
    const labelled = pages.find((p) => labelsOf(p).length > 0);
    const best = labelled ?? pages[0];
    const entry: VerificationRecord = best
      ? {
          status: labelled ? "corroborated" : "attested",
          url: best.url,
          languages: best.languages.filter((l) => wanted.includes(l)),
          labels: labelsOf(best),
          checked: today,
        }
      : { status: "unverified", checked: today };
    counts[entry.status]++;
    result[recordId(record)] = entry;
  }
  // One entry per line keeps diffs readable without pretty-printing every field.
  const lines = Object.entries(result).map(([id, v]) => `  ${JSON.stringify(id)}: ${JSON.stringify(v)}`);
  writeFileSync(VERIFICATION_FILE, `{\n${lines.join(",\n")}\n}\n`);
  console.log(`corroborated ${counts.corroborated} · attested ${counts.attested} · unverified ${counts.unverified}`);
  console.log(`Wrote ${VERIFICATION_FILE}`);
}

main().catch((error: unknown) => {
  console.error("Verification failed:", error);
  process.exit(1);
});
