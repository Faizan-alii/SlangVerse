/**
 * Emoji recognition.
 *
 * Policy: emoji are NOT word tokens. They are reported separately (`EmojiDetail`), and they act as
 * separators, so "fire🔥" gives the token "fire" plus one emoji. No meaning is attached to any emoji.
 *
 * An emoji sequence is matched as ONE unit so it is never split or corrupted:
 *  - a pair of regional indicators (flags: 🇵🇰)
 *  - keycaps (1️⃣, #️⃣)
 *  - a pictograph, optionally with variation selector U+FE0F and/or a skin-tone modifier,
 *    optionally joined to more pictographs by U+200D (zero-width joiner: 👨‍👩‍👧, ❤️‍🔥)
 *  - a tag sequence after a black flag (🏴󠁧󠁢󠁥󠁮󠁧󠁿)
 *
 * "Pictograph" means Unicode Emoji_Presentation, or Extended_Pictographic other than ©, ® and ™
 * (those three are ordinary text symbols that Unicode happens to classify as pictographic).
 */
const ELEMENT = String.raw`(?:\p{Emoji_Presentation}|(?![©®™])\p{Extended_Pictographic})️?\p{Emoji_Modifier}?`;

/** Sticky: matches only at `lastIndex`. Callers must set `lastIndex` before every use. */
export const EMOJI_RE = new RegExp(
  String.raw`\p{Regional_Indicator}{2}|${ELEMENT}[\u{E0020}-\u{E007F}]*(?:‍${ELEMENT})*`,
  "uy",
);

/** Keycap sequences start with an ASCII character, so the scanner checks them separately. */
export const KEYCAP_RE = /[#*0-9]️?⃣/uy;
