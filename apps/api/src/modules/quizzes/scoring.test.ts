import { describe, expect, it } from "vitest";
import { gradeQuiz, gradeQuizAnswer, type QuizQuestionRecord } from "./scoring.js";
import { parseQuizConfiguration, shuffle } from "./configuration.js";

const single: QuizQuestionRecord = {
  id: "q-single",
  questionType: "SINGLE_CHOICE",
  points: 1,
  options: [
    { id: "a", optionKey: "a", isCorrect: true },
    { id: "b", optionKey: "b", isCorrect: false },
  ],
};

const multiple: QuizQuestionRecord = {
  id: "q-multiple",
  questionType: "MULTIPLE_CHOICE",
  points: 2,
  options: [
    { id: "a", optionKey: "a", isCorrect: true },
    { id: "b", optionKey: "b", isCorrect: true },
    { id: "c", optionKey: "c", isCorrect: false },
  ],
};

const trueFalse: QuizQuestionRecord = {
  id: "q-tf",
  questionType: "TRUE_FALSE",
  points: 1,
  options: [
    { id: "true", optionKey: "true", isCorrect: false },
    { id: "false", optionKey: "false", isCorrect: true },
  ],
};

const selfCheck: QuizQuestionRecord = {
  id: "q-self",
  questionType: "SELF_CHECK",
  points: 1,
  options: [],
};

describe("gradeQuizAnswer", () => {
  it("accepts exactly one correct single-choice option", () => {
    const correct = gradeQuizAnswer(single, { questionId: single.id, selectedOptionIds: ["a"] });
    expect(correct.valid && correct.graded.isCorrect).toBe(true);
    const incorrect = gradeQuizAnswer(single, { questionId: single.id, selectedOptionIds: ["b"] });
    expect(incorrect.valid && incorrect.graded.isCorrect).toBe(false);
  });

  it("rejects more than one option for single choice and true/false", () => {
    expect(gradeQuizAnswer(single, { questionId: single.id, selectedOptionIds: ["a", "b"] }).valid).toBe(false);
    expect(gradeQuizAnswer(trueFalse, { questionId: trueFalse.id, selectedOptionIds: ["true", "false"] }).valid).toBe(false);
  });

  it("requires every correct option for a multiple-choice answer", () => {
    const complete = gradeQuizAnswer(multiple, { questionId: multiple.id, selectedOptionIds: ["b", "a"] });
    expect(complete.valid && complete.graded.isCorrect).toBe(true);
    const partial = gradeQuizAnswer(multiple, { questionId: multiple.id, selectedOptionIds: ["a"] });
    expect(partial.valid && partial.graded.isCorrect).toBe(false);
    expect(partial.valid && partial.graded.pointsAwarded).toBe(0);
  });

  it("rejects options from another question", () => {
    expect(gradeQuizAnswer(single, { questionId: single.id, selectedOptionIds: ["unknown"] }).valid).toBe(false);
  });

  it("scores self-check answers from the learner's own reflection", () => {
    const understood = gradeQuizAnswer(selfCheck, { questionId: selfCheck.id, selfAssessment: "understood" });
    expect(understood.valid && understood.graded.isCorrect).toBe(true);
    const review = gradeQuizAnswer(selfCheck, { questionId: selfCheck.id, selfAssessment: "review" });
    expect(review.valid && review.graded.pointsAwarded).toBe(0);
    expect(gradeQuizAnswer(selfCheck, { questionId: selfCheck.id }).valid).toBe(false);
  });
});

describe("gradeQuiz", () => {
  it("sums weighted points and applies the pass mark", () => {
    const result = gradeQuiz(
      [single, multiple, trueFalse],
      [
        { questionId: single.id, selectedOptionIds: ["a"] },
        { questionId: multiple.id, selectedOptionIds: ["a", "b"] },
        { questionId: trueFalse.id, selectedOptionIds: ["false"] },
      ],
      70,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.grade.awardedPoints).toBe(4);
    expect(result.grade.possiblePoints).toBe(4);
    expect(result.grade.score).toBe(100);
    expect(result.grade.passed).toBe(true);
  });

  it("fails a quiz when too many answers are wrong", () => {
    const result = gradeQuiz(
      [single, multiple, trueFalse],
      [
        { questionId: single.id, selectedOptionIds: ["b"] },
        { questionId: multiple.id, selectedOptionIds: ["a"] },
        { questionId: trueFalse.id, selectedOptionIds: ["true"] },
      ],
      70,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.grade.score).toBe(0);
    expect(result.grade.passed).toBe(false);
  });

  it("rejects incomplete or duplicate submissions", () => {
    expect(gradeQuiz([single], [], 70)).toMatchObject({ ok: false });
    expect(gradeQuiz(
      [single],
      [
        { questionId: single.id, selectedOptionIds: ["a"] },
        { questionId: single.id, selectedOptionIds: ["b"] },
      ],
      70,
    )).toMatchObject({ ok: false });
  });

  it("rejects answers for questions outside the quiz", () => {
    expect(gradeQuiz([single], [{ questionId: "other", selectedOptionIds: ["a"] }], 70))
      .toMatchObject({ ok: false });
  });
});

describe("quiz configuration", () => {
  it("defaults to delayed feedback with explanations", () => {
    expect(parseQuizConfiguration(null)).toEqual({
      feedback: "after_submission",
      showExplanations: true,
      randomizeQuestions: false,
      randomizeOptions: false,
    });
  });

  it("parses explicit settings", () => {
    expect(parseQuizConfiguration({
      feedback: "immediate",
      showExplanations: false,
      randomizeQuestions: true,
      randomizeOptions: true,
    })).toEqual({
      feedback: "immediate",
      showExplanations: false,
      randomizeQuestions: true,
      randomizeOptions: true,
    });
  });

  it("shuffles without dropping or duplicating items", () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = shuffle(items);
    expect(shuffled).toHaveLength(items.length);
    expect(shuffled.slice().sort()).toEqual(items.slice().sort());
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
