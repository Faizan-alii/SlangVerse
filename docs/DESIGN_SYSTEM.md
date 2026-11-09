# Design System

All tokens are defined once in `src/styles/index.css` (`@theme`) and used as Tailwind classes (`bg-violet`, `text-ink`, `rounded-panel`, …). Components never hard-code hex values.

## Direction

Inspired by the Mama Said excuse-generator screens: full-bleed colour slabs, condensed poster headlines, thick ink outlines and pill buttons. The SlangVerse version adds a chat-bubble motif and a flat "sticker" shadow. Rules: one accent colour per surface, no gradients, no glassmorphism, no glow.

## Colour

| Token | Hex | Use |
|---|---|---|
| `violet` | #7167F2 | Primary brand surface (headers, TOA block, logo) |
| `violet-deep` | #4B41D6 | Violet **text** on light backgrounds (AA) |
| `mint` | #A7F3D0 | Positive or accepted: translation result, correct answer, accepting state |
| `mint-deep` | #0F7A52 | Mint-family text (AA) |
| `coral` | #F07867 | Highlight surfaces, wrong answer |
| `coral-deep` | #B8402F | Errors and warnings as text (AA) |
| `ink` | #151515 | Text, outlines, primary buttons, footer |
| `paper` | #FAFAF7 | Page background |
| `lavender` | #EFEDFF | Soft violet fill (active nav, idle result, icon tiles) |
| `mint-pale` | #E7FAF1 | Soft mint fill (badges) |
| `muted` | #6B6B75 | Secondary text (darkened from #85858F to pass AA on paper) |
| `line` | #E8E7E4 | Hairlines and dividers |

Text on `violet`, `mint` and `coral` surfaces is always `ink`. Don't put small white text on violet or coral.

## Typography

| Role | Font | Where |
|---|---|---|
| Poster | Bebas Neue (`font-poster`) | Hero, page titles, slang terms. Large sizes only. |
| Display | Space Grotesk 500–700 (`font-display`) | h2–h4, buttons, labels, results |
| Body | Inter 400–600 (`font-sans`) | Paragraphs and UI text |

Scale: hero `clamp(4.25rem, 13vw, 9.5rem)`, page title `clamp(3.5rem, 11vw, 8.5rem)`, h2 `text-4xl → sm:text-5xl`, body `text-lg`, meta `text-sm`. Headings use `text-wrap: balance` and `-0.02em` tracking.

## Spacing & shape

- Container: `container-page` (max 76rem; 16 / 24 / 32 px side padding).
- Section rhythm: `py-16 lg:py-24`; card gaps `gap-4`; card padding `p-5 sm:p-7`.
- Radii: `rounded-full` (buttons, chips), `rounded-2xl` (inputs, small tiles), `rounded-card` 1.75rem, `rounded-panel` 2.5rem.
- Borders: `border-2 border-ink` on interactive and content surfaces. Dashed `border-ink/25` marks empty or placeholder states.
- Shadow: only `shadow-sticker` (4px 4px 0 ink) and `shadow-sticker-sm`, shown on hover and focus.

## Components

| Component | Variants |
|---|---|
| `Button` / `ButtonLink` | `primary` (ink), `brand` (violet), `mint`, `outline`, `ghost` · sizes `sm` 40px / `md` 48px / `lg` 56px · `loading` |
| `Chip` | Toggle with `aria-pressed`; `tone="light" \| "dark"` |
| `Badge` | `violet`, `mint`, `coral`, `neutral`, `ink` |
| `PreviewNotice` | Dashed note for anything not yet backed by a real engine |
| `PageHeader` | Colour slab (`violet`, `mint`, `coral`, `lavender`) with a poster title |

Principles: every interactive element is a real `<button>` or `<a>`, has a visible `:focus-visible` ring (3px violet) and is at least 40px tall.

## Breakpoints

Tailwind defaults: `sm` 640, `md` 768, `lg` 1024, `xl` 1280. Desktop layouts switch at `lg` (two-column hero, translator, DFA Lab; four-column slang grid). Below `lg` the nav becomes a full-screen menu. The DFA canvas scrolls sideways inside its card below about 500px.

## Motion

The full motion system (tokens, intro timeline, scroll choreography) is in [ANIMATION_SYSTEM.md](ANIMATION_SYSTEM.md). The table below is the Phase 01 summary.

| Pattern | Spec |
|---|---|
| Page transition | opacity + 14px y, 0.3s, ease `[0.22, 1, 0.36, 1]` |
| Scroll reveal (`Reveal`) | opacity + 24px y, 0.55s, once, small stagger |
| Hero | staggered text (90ms); slabs rotate in (140ms stagger) |
| Buttons / cards | CSS translate + sticker shadow, 200–300ms |
| Nav active | shared `layoutId` spring pill |
| Translator | result cross-fade; copy label swaps to "Copied" |

Only transform and opacity are animated, and nothing loops. `<MotionConfig reducedMotion="user">` turns off transform animations for users who prefer reduced motion, and a CSS media query removes CSS transitions and smooth scrolling.
