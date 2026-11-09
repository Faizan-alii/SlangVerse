# Animation System

All motion uses **Motion for React** (`motion/react`, already a dependency); no other animation libraries were added. The visual design (colours, type, components, spacing) is unchanged. This layer only controls how things enter and respond.

Motion reference: the TaxFarm landing-page animation by Musemind, used only for its storytelling ideas. One continuous opening sequence hands off into the real page; typography rises out of masks; sections reveal in a deliberate order. None of its branding, colours or visuals were used.

## Files

| File | Role |
|---|---|
| `src/animations/transitions.ts` | Easing curves and durations (the motion tokens) |
| `src/animations/variants.ts` | Shared `hidden` → `show` variants: `fadeUp`, `fadeUpSmall`, `slideIn`, `lineReveal`, `strokeDraw`, `iconPop`, `stagger()` |
| `src/components/animations/introContext.ts` | Intro phase type, context and `useIntro()` hook |
| `src/components/animations/IntroProvider.tsx` | Decides once per page load whether the intro plays; owns the phase |
| `src/components/animations/CinematicIntro.tsx` | The intro overlay and its timeline |
| `src/components/animations/ScrollReveal.tsx` | Runs child variants once when scrolled into view |
| `src/components/common/Reveal.tsx` | Single-block fade-up (used on inner pages) |
| `src/components/common/SlangBubble.tsx` | Shared bubble so intro tokens and hero bubbles are identical |
| `src/pages/Home/heroSlabs.ts` | Hero slab data shared by the hero and the intro (term, angle) |
| `src/utils/motionPreference.ts` | Reduced-motion check used before the intro starts |

## Motion tokens

| Easing | Curve | Used for |
|---|---|---|
| `out` | `0.22, 1, 0.36, 1` | Default UI: cards, panels, page transitions |
| `outExpo` | `0.16, 1, 0.3, 1` | Typography and big reveals (headline masks, wordmark, TOA block) |
| `inOut` | `0.65, 0, 0.35, 1` | Elements travelling between two places (intro hand-off) |
| `soft` | `0.33, 1, 0.68, 1` | Background fades |

| Kind | Duration |
|---|---|
| Hover (CSS) | 180–300 ms |
| Small pieces (chips) | 450 ms |
| Cards, text | 550–650 ms |
| Sections, panels | 750 ms |
| Headline lines | 850 ms |
| Intro flight | 900–950 ms |

Only `transform`, `opacity` and (once, on the TOA block) `clip-path` are animated. The one exception is the wordmark's `letter-spacing` during the intro, which plays once inside a fixed-width box, so nothing around it moves.

## Cinematic intro

### When it plays

| Situation | Intro |
|---|---|
| Opening the site on `/` | Full intro |
| Reloading `/` | Full intro (every full page load of Home) |
| Navigating back to Home inside the app | No intro, just the normal hero entrance (decided once per page load) |
| Landing directly on an inner route, e.g. `/dictionary` | None, including if you then go Home |
| `prefers-reduced-motion: reduce` (e.g. Windows "Animation effects" off) | None; the page appears with opacity-only transitions |

No storage is used. An earlier version remembered the intro per tab with `sessionStorage`, so reloads skipped it. That was changed so every fresh load of Home plays it.

### Timeline (about 3.4 s)

| Time | Scene | What moves |
|---|---|---|
| 0–0.6 s | 01 Arrival | Logo mark fades and scales from 0.7 to 1 and rises 14 px on the paper background. |
| 0.45–1.3 s | 02 Brand | `slangverse.` fades in while its tracking tightens from 0.22em to its real value. An invisible copy holds the final width, so the mark never shifts. |
| 1.15–2.05 s | 03 Slang | Six bubbles (Rizz, No Cap, Sus, Slay, Delulu, Ate) frame the wordmark, staggered 70 ms, each rising and scaling slightly into place. |
| 2.05–3.0 s | 04 Hand-off | The background fades. The logo flies to the navbar logo's exact position at scale 1. Rizz, Sus and Delulu fly onto their hero bubbles at the slabs' angles while the other three step back and fade. Under the overlay, the hero label, masked headline lines, violet underline, paragraph and CTAs reveal, and navbar links fade in. |
| 3.0–3.4 s | 05 Settle | Phase `land`: the real navbar logo and hero slabs take over from the copies, which sit exactly on top, so the swap is invisible. Phase `done`: the overlay unmounts. |

**How the hand-off works:** the intro renders the *same* markup as the destination. The logo uses `LOGO_ROOT_CLASS` and `WORDMARK_CLASS` from `Logo.tsx`, and the tokens use the hero's `SlangBubble`. At hand-off it measures each copy and its target with `getBoundingClientRect()` and animates translate, scale and rotate so the copy lands exactly on the target. Targets carry `data-intro-target="logo" | "rizz" | "sus" | "delulu"`. On short screens, a target below the fold gets its token faded out during the flight.

### Phases

`intro → reveal → land → done`, forward only (`advance()` ignores backward moves).

| Phase | Hero text | Navbar links | Navbar logo | Hero slabs | Overlay |
|---|---|---|---|---|---|
| intro | hidden | hidden | hidden | hidden (already at final angle) | brand + tokens |
| reveal | revealing | fading in | hidden | hidden | background fading, copies flying |
| land | shown | shown | **shown** | **fading in** | copies on top of the real ones |
| done | shown | shown | shown | shown | removed |

When the intro doesn't play, the phase starts at `done` and every component uses its normal entrance.

### User control and safety

- **Skip:** a "Skip intro" button (bottom right) and **any** key, pointer press, wheel or touch-scroll jump straight to `done`. The overlay fades out in 250 ms.
- **Never blocks:** the overlay is `pointer-events: none`, so a click on the page underneath both skips the intro and reaches its target.
- **Focus:** nothing is trapped. Tab skips the intro and focus goes to "Skip to content" as usual.
- **Screen readers:** the overlay is `aria-hidden`. The real homepage is in the DOM from the start.
- **Failsafes:** each wait is capped by wall-clock time, and a 5-second timer forces `done`. This matters when frames are paused, e.g. a background tab.
- No flashing; no looping motion.

## Hero underline

"Everything." originally had a filled mint block behind it. It was replaced with a single violet stroke (an SVG path with a slight hand-drawn curve) under the word, excluding the full stop. It wipes in left to right with `strokeDraw` (a `clip-path` wipe; `pathLength` was dropped because it measured the stretched stroke wrongly and stopped short). The headline mask on that line bleeds `0.22em` downward so the stroke isn't clipped.

## Homepage scroll reveals

All play once (`viewport.once`) via `<ScrollReveal>` driving child variants.

| Section | Choreography |
|---|---|
| Hero (no intro) | Label → headline lines rise out of masks (110 ms apart) → a hand-drawn violet underline wipes in under "Everything" → paragraph → CTAs (80 ms apart). The hero slabs drift up to 48 px slower than the page while scrolling (parallax; off with reduced motion). |
| Translator preview | Input panel rises → its sample chips appear one by one → result panel slides in from the right. |
| Popular slang | Eight cards fade up, 60 ms apart. |
| How it works | Steps arrive in order (140 ms apart); each icon tile pops with a small turn just after its card. |
| TOA | Violet block opens from a slightly inset clip-path frame → kicker → headline rises from its mask → copy and CTA → three concept cards (100 ms apart). No connecting lines or fake automata activity. |
| Footer | The two columns fade up once. |

**Page-transition gotcha (fixed):** `RootLayout` must not use `<AnimatePresence initial={false}>`. Motion passes that setting to *every* motion element inside the page, so on the first page load all scroll reveals rendered already "shown" and never animated (they only worked after navigating to another page and back). The first-load "no fade" now lives on `<motion.main initial={false}>` for the first page only, which affects nothing below it.

`TranslatorPanel` is shared with `/translator`. Its variants only play when a parent drives them, so on the Translator page they are inert and the page is unchanged.

## Reduced motion

1. `IntroProvider` checks `prefers-reduced-motion` before deciding to play: no intro.
2. `<MotionConfig reducedMotion="user">` removes transform and layout animation site-wide; opacity fades remain.
3. Parallax and the TOA clip-path reveal check `useReducedMotion()` and are turned off.
4. A CSS media query removes CSS transitions and smooth scrolling (from Phase 01).

## Testing (2026-11-09, Chromium in the desktop app's browser pane)

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run build` | Pass. JS 492 KB (158 KB gzip, +12 KB for the motion APIs used) |
| Intro plays on first load of `/` (1440 and 375 px) | Pass, all five scenes observed |
| Hand-off accuracy, measured every frame | Logo and all three bubbles land on identical centre and size as their targets (0 px difference) at 1440 and 375 px |
| Logo mark stays still during wordmark reveal | Pass, after a fix (it drifted before the fixed-width fix) |
| Reload of `/` | Intro plays (re-checked after the session-flag removal) |
| Inner-route landing, in-app navigation back to Home | No intro; regular hero entrance |
| Tab key during intro | Skips; focus to "Skip to content" with visible ring |
| Skip button | Sets the phase to `done` immediately |
| Inner pages, including `/translator` with the shared panel | Unchanged, fully visible |
| Scroll reveals | All sections trigger and settle at full opacity |
| Horizontal overflow at 320 / 375 / 768 / 1024 / 1440 px | None from this work. `/quiz` at 320 px briefly reports +10 px from its existing card slide-in while frozen mid-animation; body `overflow-x: hidden` prevents scrolling |
| Console errors | None |

**Not verified:**
- Reduced motion with the OS setting on. The browser pane can't emulate it; the code paths are listed above.
- Real-time smoothness. The pane was hidden during testing, which pauses frames, so the timeline was stepped through with screenshots rather than watched live. That is also how the frame-pausing failsafes were found and added.
- Firefox and Safari.
