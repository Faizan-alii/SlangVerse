import { createContext, useContext } from "react";

/**
 * Intro phases, always moving forward:
 *  intro  → brand + slang tokens on the overlay, homepage hidden underneath
 *  reveal → overlay fades, logo and tokens fly to their real positions, hero text reveals
 *  land   → real navbar logo and hero slabs take over from the flying copies
 *  done   → overlay removed, normal page
 */
export type IntroPhase = "intro" | "reveal" | "land" | "done";

export const INTRO_PHASES: IntroPhase[] = ["intro", "reveal", "land", "done"];

export interface IntroContextValue {
  /** Whether the cinematic intro runs on this page load. False for repeat visits, inner routes and reduced motion. */
  played: boolean;
  phase: IntroPhase;
  /** Moves to `phase` if it is later than the current one. */
  advance: (phase: IntroPhase) => void;
  skip: () => void;
}

export const IntroContext = createContext<IntroContextValue>({
  played: false,
  phase: "done",
  advance: () => {},
  skip: () => {},
});

export function useIntro(): IntroContextValue {
  return useContext(IntroContext);
}
