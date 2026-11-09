# Data Sources

## How the dataset was made

1. **Authoring.** All 1,193 entries (meanings, examples, usage notes, tone and region labels) were written in original plain English for SlangVerse. No definitions or example collections were copied from any dictionary or website.
2. **Automated corroboration.** Every term was then checked against Wiktionary with `scripts/verify-dictionary.ts` (run 2026-11-09). Results are stored per entry in `src/data/slang/verification.json` and shown on each detail page.
3. **Curation.** The validator found duplicates and alt-spelling clashes; these were merged or fixed by hand. Weak or speculative candidates were removed before release (about 170 drafts cut).

## Sources used

| Source | URL | How it's used | Licence / terms |
|---|---|---|---|
| Wiktionary (English) | https://en.wiktionary.org | Checks that each term has a page in a relevant language and reads its usage-label templates (`{{lb|en|slang}}`, `{{initialism of|…}}`, regional labels). Only the page URL, language names and matched label keywords are stored. **No Wiktionary text is copied.** | Content CC BY-SA 4.0. Linked and attributed on every corroborated entry. |
| MediaWiki Action API | https://en.wiktionary.org/w/api.php | Transport for the check above: `action=query&prop=revisions`, 50 titles per request, one request at a time with 1.5 s pauses and `Retry-After` backoff. | Public API; the script sends a descriptive User-Agent as Wikimedia asks. |

The Wiktionary REST definition endpoint was tried first but rejected: it strips the usage labels that show whether a sense is slang.

### Language sections that count

Labels are read only from language sections relevant to the entry: English for all entries, plus Tagalog/Cebuano for Filipino entries, Hindi/Urdu/Punjabi for South Asian entries, and Jamaican Creole/Scots for British entries. A page that exists only in, say, Polish does not attest an English slang term.

### Labels that count as corroboration

slang, Internet, informal, colloquial, text messaging, video games, AAVE, MLE (Multicultural London English), neologism, humorous, vulgar, derogatory, regional (Australia, UK/British, India, Pakistan, Philippines, Ireland, Scotland, NZ, US), social media, cryptocurrency, programming/computing, fandom, LGBTQ/ballroom, and initialism/acronym/abbreviation/clipping templates.

## Verification results

| Status | Entries | Meaning |
|---|---:|---|
| Corroborated | 828 | Wiktionary has the term with one of the labels above. |
| Attested | 131 | Wiktionary has the term in a relevant language, but no slang label was found. The slang sense here is editorial. |
| Editorial | 234 | No Wiktionary page was found under the term or its spelling variants. Mostly multi-word catchphrases, recent memes and platform jargon. |

## Limitations (please read before citing)

- **Corroboration is per term, not per meaning.** A corroborated entry means Wiktionary labels *some* sense of the word as slang or informal. It doesn't prove SlangVerse's wording matches that sense; that was not machine-checked.
- **Origins** (69 entries) are editorial summaries of widely reported histories (e.g. "rizz" as Oxford Word of the Year 2023). They aren't individually sourced yet.
- **Editorial entries** (234) rely on the project's own knowledge. They're labelled in the UI, and adding sources for them is the main follow-up task.
- **Not used:** Cambridge, Oxford, Merriam-Webster and Know Your Meme were *not* queried. Their content is copyrighted and has no open API for this use, so no claims are made from them. Urban Dictionary was not used.
- Wikimedia rate-limited the first run (HTTP 429). The script now honours `Retry-After` and paces requests; please keep it that way.

## Re-running verification

```bash
npm run verify:dictionary
```

This takes about 5–8 minutes for ~2,100 title variants and rewrites `verification.json` with today's date. It runs only when a person starts it, never during build or tests.
