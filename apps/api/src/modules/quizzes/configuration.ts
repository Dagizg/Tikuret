export type QuizFeedbackMode = "immediate" | "after_submission";

export type QuizConfiguration = {
  feedback: QuizFeedbackMode;
  showExplanations: boolean;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
};

const defaults: QuizConfiguration = {
  feedback: "after_submission",
  showExplanations: true,
  randomizeQuestions: false,
  randomizeOptions: false,
};

export function parseQuizConfiguration(value: unknown): QuizConfiguration {
  if (!value || typeof value !== "object" || Array.isArray(value)) return defaults;
  const record = value as Record<string, unknown>;
  return {
    feedback: record.feedback === "immediate" ? "immediate" : "after_submission",
    showExplanations: record.showExplanations !== false,
    randomizeQuestions: record.randomizeQuestions === true,
    randomizeOptions: record.randomizeOptions === true,
  };
}

export function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}
