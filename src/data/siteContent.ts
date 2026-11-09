/** Navigation and shared copy, kept out of components so it can be edited in one place. */
export interface NavItem {
  label: string;
  to: string;
}

export const navItems: NavItem[] = [
  { label: "Home", to: "/" },
  { label: "Translator", to: "/translator" },
  { label: "Dictionary", to: "/dictionary" },
  { label: "DFA Lab", to: "/dfa-lab" },
  { label: "Quiz", to: "/quiz" },
  { label: "About", to: "/about" },
];

export type ToaConceptId = "dfa" | "regex" | "transitions";

export interface ToaConcept {
  id: ToaConceptId;
  title: string;
  description: string;
  /** Planned phase in which this concept becomes functional. */
  plannedPhase: string;
}

export const toaConcepts: ToaConcept[] = [
  {
    id: "dfa",
    title: "DFA Recognition",
    description: "Each slang term becomes a path of states. Reading a word character by character either lands on an accepting state, or it doesn't.",
    plannedPhase: "Phase 02",
  },
  {
    id: "regex",
    title: "Regex Pattern Matching",
    description: "Regular expressions catch spelling variants like “sooo sus” or “nocap”, so you don't have to type the textbook form.",
    plannedPhase: "Phase 03",
  },
  {
    id: "transitions",
    title: "State Transition Visualization",
    description: "Watch the automaton move state by state as it reads your input, with every transition highlighted and logged.",
    plannedPhase: "Phase 04",
  },
];

export const SITE = {
  name: "SlangVerse",
  tagline: "Decode the Internet Language.",
  course: "Theory of Automata",
  /** Placeholders — replace with real details before submission. */
  institution: "[University Name]",
  team: "[Team Name]",
  instructor: "[Instructor Name]",
} as const;
