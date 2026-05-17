import type { QuizQuestion } from "@/types/quiz";

function createQuestion(
  id: string,
  prompt: string,
  options: string[],
  correctAnswer: number,
  durationSec = 20,
): QuizQuestion {
  return {
    id,
    prompt,
    options,
    correctAnswer,
    durationSec,
  };
}

export const defaultQuizTitle = "Parallax Quiz Arena";

export const defaultQuestions: QuizQuestion[] = [
  createQuestion(
    "q1",
    "Which planet in our solar system is known for its prominent ring system?",
    ["Mars", "Saturn", "Venus", "Mercury"],
    1,
    18,
  ),
  createQuestion(
    "q2",
    "What does CSS stand for in frontend development?",
    [
      "Creative Style Sheets",
      "Computer Styled Sections",
      "Cascading Style Sheets",
      "Colorful System Syntax",
    ],
    2,
    20,
  ),
  createQuestion(
    "q3",
    "Which data structure works on a first-in, first-out basis?",
    ["Stack", "Queue", "Graph", "Tree"],
    1,
    16,
  ),
];
