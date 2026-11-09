import type { Variants } from "motion/react";
import { duration, ease } from "./transitions";

/**
 * Shared variants. All use the labels "hidden" → "show" so they can be nested:
 * a parent with `initial="hidden" whileInView="show"` drives every child below it.
 */

/** Container that only staggers its children. */
export function stagger(gap = 0.08, delay = 0): Variants {
  return { hidden: {}, show: { transition: { staggerChildren: gap, delayChildren: delay } } };
}

/** Default content reveal: fade + short rise. */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: duration.card, ease: ease.out } },
};

/** Panels that enter from the side, e.g. a result next to its input. */
export const slideIn: Variants = {
  hidden: { opacity: 0, x: 28 },
  show: { opacity: 1, x: 0, transition: { duration: duration.section, ease: ease.out } },
};

/** Small pieces (chips, tags): shorter travel, quicker. */
export const fadeUpSmall: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: ease.out } },
};

/** Headline line rising out of a clipped mask. Pair with <MaskLine>. */
export const lineReveal: Variants = {
  hidden: { y: "130%" },
  show: { y: "0%", transition: { duration: 0.85, ease: ease.outExpo } },
};

/**
 * Hand-drawn underline wiping in left to right, like a pen stroke.
 * A clip-path wipe (not pathLength) so it stays exact on a stretched, constant-width SVG stroke.
 */
export const strokeDraw: Variants = {
  hidden: { clipPath: "inset(-50% 100% -50% 0%)" },
  show: { clipPath: "inset(-50% 0% -50% 0%)", transition: { duration: 0.7, delay: 0.5, ease: ease.inOut } },
};

/** Icon tile: small scale-up with a slight turn. Used once per card, never looped. */
export const iconPop: Variants = {
  hidden: { opacity: 0, scale: 0.6, rotate: -12 },
  show: { opacity: 1, scale: 1, rotate: 0, transition: { duration: 0.55, delay: 0.15, ease: ease.outExpo } },
};
