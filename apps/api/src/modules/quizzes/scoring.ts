export type QuizQuestionType = "SELF_CHECK" | "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TRUE_FALSE";

export type QuizQuestionRecord = {
  id: string;
  questionType: string;
  points: number;
  options: Array<{
    id: string;
    optionKey: string;
    isCorrect: boolean;
  }>;
};

export type QuizAnswerInput = {
  questionId: string;
  selectedOptionIds?: string[];
  selfAssessment?: "understood" | "review";
};

export type GradedQuizAnswer = {
  questionId: string;
  selectedOptionIds: string[];
  selectedOptionKeys: string[];
  isCorrect: boolean;
  pointsAwarded: number;
};

export type QuizGrade = {
  answers: GradedQuizAnswer[];
  score: number;
  awardedPoints: number;
  possiblePoints: number;
  passed: boolean;
};

export function gradeQuizAnswer(
  question: QuizQuestionRecord,
  answer: QuizAnswerInput,
): { valid: true; graded: GradedQuizAnswer } | { valid: false; reason: string } {
  const type = question.questionType as QuizQuestionType;
  if (type === "SELF_CHECK") {
    if (answer.selfAssessment !== "understood" && answer.selfAssessment !== "review") {
      return { valid: false, reason: "Self-check questions require a self-assessment value." };
    }
    const isCorrect = answer.selfAssessment === "understood";
    return {
      valid: true,
      graded: {
        questionId: question.id,
        selectedOptionIds: [],
        selectedOptionKeys: [answer.selfAssessment],
        isCorrect,
        pointsAwarded: isCorrect ? question.points : 0,
      },
    };
  }

  const selectedIds = [...new Set(answer.selectedOptionIds ?? [])];
  if (selectedIds.length === 0) return { valid: false, reason: "Select at least one answer option." };
  const selectedOptions = selectedIds
    .map((id) => question.options.find((option) => option.id === id))
    .filter((option): option is QuizQuestionRecord["options"][number] => Boolean(option));
  if (selectedOptions.length !== selectedIds.length) {
    return { valid: false, reason: "An answer option does not belong to this question." };
  }
  if (["SINGLE_CHOICE", "TRUE_FALSE"].includes(type) && selectedOptions.length !== 1) {
    return { valid: false, reason: "This question accepts exactly one answer." };
  }

  const correctIds = question.options.filter((option) => option.isCorrect).map((option) => option.id).sort();
  const answerIds = selectedOptions.map((option) => option.id).sort();
  const isCorrect = correctIds.length === answerIds.length
    && correctIds.every((id, index) => id === answerIds[index]);
  return {
    valid: true,
    graded: {
      questionId: question.id,
      selectedOptionIds: answerIds,
      selectedOptionKeys: selectedOptions.map((option) => option.optionKey),
      isCorrect,
      pointsAwarded: isCorrect ? question.points : 0,
    },
  };
}

export function gradeQuiz(
  questions: QuizQuestionRecord[],
  answers: QuizAnswerInput[],
  passingScore: number,
): { ok: true; grade: QuizGrade } | { ok: false; reason: string } {
  if (new Set(answers.map((answer) => answer.questionId)).size !== answers.length) {
    return { ok: false, reason: "Each question may be answered once per submission." };
  }
  const questionById = new Map(questions.map((question) => [question.id, question]));
  const graded: GradedQuizAnswer[] = [];
  for (const answer of answers) {
    const question = questionById.get(answer.questionId);
    if (!question) return { ok: false, reason: "An answer does not belong to this quiz." };
    const result = gradeQuizAnswer(question, answer);
    if (!result.valid) return { ok: false, reason: result.reason };
    graded.push(result.graded);
  }
  if (graded.length !== questions.length) {
    return { ok: false, reason: "Answer every knowledge-check question before submitting." };
  }
  const possiblePoints = questions.reduce((total, question) => total + question.points, 0);
  const awardedPoints = graded.reduce((total, answer) => total + answer.pointsAwarded, 0);
  const score = possiblePoints === 0 ? 0 : Math.round((awardedPoints / possiblePoints) * 100);
  return {
    ok: true,
    grade: {
      answers: graded,
      score,
      awardedPoints,
      possiblePoints,
      passed: score >= passingScore,
    },
  };
}
