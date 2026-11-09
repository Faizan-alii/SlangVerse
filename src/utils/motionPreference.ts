/** True when the visitor's OS/browser asks for reduced motion; the intro is skipped for them. */
export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
