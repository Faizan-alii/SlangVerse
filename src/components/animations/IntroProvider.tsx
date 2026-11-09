import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import { INTRO_PHASES, IntroContext, type IntroPhase } from "./introContext";
import { prefersReducedMotion } from "../../utils/motionPreference";

/**
 * Decides once, at page load, whether the intro plays:
 * every full load or reload of "/" (unless reduced motion is requested).
 * The decision is made when the app mounts, so client-side navigation back to Home never replays it,
 * and a visit that starts on an inner route never shows it.
 */
export function IntroProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [played] = useState(() => pathname === "/" && !prefersReducedMotion());
  const [phase, setPhase] = useState<IntroPhase>(played ? "intro" : "done");

  const advance = useCallback((next: IntroPhase) => {
    setPhase((current) => (INTRO_PHASES.indexOf(next) > INTRO_PHASES.indexOf(current) ? next : current));
  }, []);

  const skip = useCallback(() => advance("done"), [advance]);

  const value = useMemo(() => ({ played, phase, advance, skip }), [played, phase, advance, skip]);

  return <IntroContext.Provider value={value}>{children}</IntroContext.Provider>;
}
