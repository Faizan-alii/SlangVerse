# Dictionary Data Guide

How to add and maintain entries in `src/data/slang/entries/`.

## Adding an entry

1. Pick the file for the entry's **main** category (e.g. `gaming.json`). Each file holds one category.
2. Add one JSON object on its own line inside `"entries"`.
3. Run `npm run validate:dictionary`. Fix every error.
4. Optionally run `npm run verify:dictionary` to check new terms against Wiktionary. It makes about 50 requests and takes a few minutes; please don't run it in a loop.
5. Run `npm test`.

```json
{"term":"rizz","meaning":"Charm; the ability to attract a romantic interest.","pos":"noun","examples":["He got her number in five minutes. Unreal rizz."],"alt":["riz"],"synonyms":["game"]}
```

## Fields

**Required:** `term`, `meaning`.
**Strongly expected** (the validator warns if missing): `pos`, `examples`.

| Field | Type | Notes |
|---|---|---|
| `term` | string | As people write it. Lowercase unless it's a proper noun or usually capitalised. |
| `id` | string | Optional. Defaults to the slugified term (`no cap` → `no-cap`). Set it only to avoid a clash. Never change an existing id: URLs and later phases depend on it. |
| `meaning` | string | One plain-English line in your own words. |
| `definition` | string | Longer explanation, only if you have one. |
| `pos` | `noun · verb · adjective · adverb · interjection · phrase · acronym · abbreviation · emoji · suffix` | |
| `examples` | string[] | Original, neutral sentences. Never copy from dictionaries. |
| `senses` | Sense[] | Extra meanings (see below). |
| `also` | CategoryId[] | Secondary categories. |
| `subcategory` | string | Free text, e.g. `"cheating"`. |
| `synonyms` | string[] | Related slang; linked on the detail page if they exist as entries. |
| `alt` | string[] | Other spellings. Don't list a spelling that is its own entry. |
| `abbreviations` | string[] | Shortened forms. |
| `stands_for` | string | Expansion of an acronym (also searchable). |
| `pronunciation` | string | Simple respelling. |
| `origin` | string | **Only** if well documented. Prefer adding a source. |
| `region` | string[] | Defaults to `["Global"]`. Use country names (`"United Kingdom"`, `"Pakistan"`). |
| `platform` | string[] | e.g. `["Reddit"]`. |
| `usage` | string | Who uses it, when, and any caution. |
| `tone` | Tone[] | `positive, negative, neutral, humorous, sarcastic, affectionate, dismissive, emphatic, ironic` |
| `formality` | `very-informal · informal · neutral` | Defaults to `informal`. |
| `offensiveness` | `none · mild · vulgar · offensive` | Defaults to `none`. |
| `popularity` | `very-common · common · niche` | Only with a real source. Never guess. |
| `status` | `current · emerging · dated · historical` | Defaults to `current`. |
| `sources` | Source[] | `{ "name", "url", "note", "license", "accessed" }`. Wiktionary sources are added automatically from `verification.json`. |

## Multiple meanings

If a word means different things in different contexts, use **one entry with senses**. Never two entries.

```json
{"term":"op","meaning":"Original poster; the person who started a thread.","pos":"acronym","examples":["OP, can you post an update?"],"senses":[{"meaning":"Overpowered; too strong.","context":"gaming","partOfSpeech":"adjective","examples":["That sword is so OP."]}]}
```

Two different words with the same meaning (`fire`, `lit`) stay **separate** entries. Link them with `synonyms`.

## Categories

Valid ids are listed in `src/data/slang/slang.categories.ts`. Put each entry in the **one** category that best describes where it comes from. Use `also` for other places it's common.
- Regional categories (`british`, `australian`, `south-asian`, `filipino`) are for terms whose main identity is regional. Also set `region`.
- `aave` is for terms rooted in African American Vernacular English. Note the origin respectfully, and don't present AAVE grammar as "slang mistakes".

To add a category: add its id to the `CategoryId` type and its info to `CATEGORIES`, then create `entries/<id>.json`.

## Duplicate prevention

The validator compares terms in **compact form**: lowercase, without accents, spaces or punctuation (`No-Cap!` = `nocap`).
- **Same compact term twice:** error. Merge them as senses.
- **Same id twice:** error.
- **An `alt` spelling that's another entry's main term:** warning. Remove the alt, or merge the entries.

Symbols are stripped, so purely symbolic terms (`:)`, `<3`) aren't supported yet.

## Content quality rules

- Write meanings and examples **yourself**, in simple English. Never copy dictionary text: Wiktionary is CC BY-SA, Urban Dictionary and others are copyrighted.
- **Never invent** a meaning, origin, region or popularity. If unsure, leave the field out.
- Mark mature content honestly. For `offensive` terms, explain the harm in `usage` and leave `examples` empty rather than write an insult.
- No hateful example sentences, and no stereotypes presented as fact.
- Mark region- or community-specific terms with `region` and `usage`.
- Use `status` for dated and historical terms instead of deleting them.

## Validating

```bash
npm run validate:dictionary
```

```bash
npm run validate:dictionary -- --format
```

The first prints the report; the second also rewrites files one-entry-per-line. Exit code 1 means there are errors to fix. Invalid records are excluded from the app until fixed; the report lists each one with file, term and reason.

## How entries feed the DFA (Phase 04)

The DFA is built from each entry's `term`, `alt` (alternative spellings) and `abbreviations`, normalised with the Phase 03 rules. Synonyms and `stands_for` are **not** patterns. An alternative spelling is the only way for a typed variant such as `nocap` or `riz` to be recognised, so list the forms people really type. Two entries that share a token sequence are both returned on a match (the DFA reports these as duplicate patterns), and an alt made only of emoji or symbols produces no pattern. Run `npm run report:dfa` to see the effect of changes.

## How entries feed the Regex engine (Phase 05)

The regex engine uses the same sources as the DFA: `term`, `alt` and `abbreviations`, normalised with the Phase 03 rules, and nothing else. Entries that normalise to the same expression share one regex and are all returned. Dictionary text is escaped, so it can never act as regex syntax. Run `npm run report:regex` to see the effect of changes.
