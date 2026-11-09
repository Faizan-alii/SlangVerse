import type { QuizQuestion } from "../types/slang";

/** Sample questions to design the quiz screens. Full quiz logic is a later phase. */
export const quizSamples: QuizQuestion[] = [
  {
    id: "q1",
    prompt: "Your friend says the new café is “bussin”. What do they mean?",
    options: ["It's crowded", "The food is really good", "It's expensive", "It just opened"],
    answerIndex: 1,
    explanation: "“Bussin” means something — usually food — is really good.",
  },
  {
    id: "q2",
    prompt: "“That excuse is kinda sus.” The excuse is…",
    options: ["Suspicious", "Super", "Sustainable", "Sad"],
    answerIndex: 0,
    explanation: "“Sus” is short for suspicious.",
  },
  {
    id: "q3",
    prompt: "Someone replies “bet” to your plan. They are…",
    options: ["Making a wager", "Disagreeing", "Agreeing", "Confused"],
    answerIndex: 2,
    explanation: "“Bet” means okay or agreed.",
  },
];
