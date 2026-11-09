/**
 * Motion tokens. Every animation on the site picks its easing and duration from here,
 * so timing stays consistent. See docs/ANIMATION_SYSTEM.md.
 */
export const ease = {
  /** Default UI ease-out: quick start, long gentle settle. */
  out: [0.22, 1, 0.36, 1],
  /** Stronger ease-out for typography and big reveals. */
  outExpo: [0.16, 1, 0.3, 1],
  /** Symmetric ease for elements travelling between two positions (intro hand-off). */
  inOut: [0.65, 0, 0.35, 1],
  /** Soft fade for backgrounds. */
  soft: [0.33, 1, 0.68, 1],
} as const;

/** Seconds. */
export const duration = {
  hover: 0.18,
  button: 0.22,
  text: 0.6,
  card: 0.6,
  section: 0.75,
  flight: 0.95,
} as const;
