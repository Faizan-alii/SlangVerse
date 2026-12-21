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
  { label: "Regex Lab", to: "/regex-lab" },
  { label: "Quiz", to: "/quiz" },
  { label: "History", to: "/history" },
  { label: "About", to: "/about" },
];

export type ToaConceptId = "dfa" | "regex" | "transitions";

export interface ToaConcept {
  id: ToaConceptId;
  title: string;
  description: string;
  /** The page where this concept can be tried. */
  to: string;
  linkLabel: string;
}

/** The three Theory of Automata ideas shown on the home page. Every one links to a working page. */
export const toaConcepts: ToaConcept[] = [
  {
    id: "dfa",
    title: "DFA Recognition",
    description:
      "The dictionary is compiled into one deterministic finite automaton over word tokens. It reads a sentence one token at a time and enters an accepting state whenever a slang expression has just been read.",
    to: "/dfa-lab",
    linkLabel: "Open the DFA Lab",
  },
  {
    id: "regex",
    title: "Regex Pattern Matching",
    description:
      "Every dictionary expression also becomes an escaped regular expression with Unicode word edges, so “bet” never matches “better”. It runs on its own, and the translator compares it with the DFA.",
    to: "/regex-lab",
    linkLabel: "Open the Regex Lab",
  },
  {
    id: "transitions",
    title: "State Transition Visualization",
    description: "Pick an expression, see its automaton as a diagram and a transition table, then step through an input and watch every state change.",
    to: "/dfa-lab",
    linkLabel: "Try the visualizer",
  },
];

export interface TeamMember {
  name: string;
  role: string;
}

export const SITE = {
  name: "SlangVerse",
  tagline: "Decode the Slang. Explore the Verse.",
  /**
   * Project team shown on the About page. Add { name, role } entries here; while the list is empty the section is
   * not shown (no placeholder cards).
   */
  team: [] as TeamMember[],
} as const;
