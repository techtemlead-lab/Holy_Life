export type QuizQuestionResult = {
  points: number;
  selectedOptionId: string | null;
  correctOptionId: string;
};

export function scoreQuiz(questions: readonly QuizQuestionResult[]): {
  earnedPoints: number;
  totalPoints: number;
  score: number;
} {
  const totalPoints = questions.reduce((sum, item) => sum + Math.max(0, item.points), 0);
  const earnedPoints = questions.reduce(
    (sum, item) =>
      sum + (item.selectedOptionId === item.correctOptionId ? Math.max(0, item.points) : 0),
    0,
  );
  const score = totalPoints <= 0 ? 0 : Math.round((earnedPoints / totalPoints) * 100);
  return { earnedPoints, totalPoints, score };
}

export class QuizValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QuizValidationError";
  }
}

export interface ParsedMcqOption {
  label: string;
  isCorrect: boolean;
  position: number;
}

export interface ParsedMcqQuestion {
  prompt: string;
  explanation: string | null;
  points: number;
  options: ParsedMcqOption[];
}

export const MCQ_MIN_OPTIONS = 2;
export const MCQ_MAX_OPTIONS = 8;

const LEGACY_LABELS = ["A", "B", "C", "D"] as const;

export function parseMcqQuestionForm(form: FormData): ParsedMcqQuestion {
  const prompt = String(form.get("prompt") ?? "").trim();
  if (prompt.length < 3 || prompt.length > 500) {
    throw new QuizValidationError("Question text must be between 3 and 500 characters.");
  }

  const rawExplanation = String(form.get("explanation") ?? "").trim();
  if (rawExplanation.length > 2000) {
    throw new QuizValidationError("Explanation must be 2000 characters or fewer.");
  }
  const explanation = rawExplanation ? rawExplanation : null;

  const rawPoints = String(form.get("points") ?? "1").trim();
  const parsedPoints = Number(rawPoints === "" ? "1" : rawPoints);
  if (!Number.isInteger(parsedPoints) || parsedPoints < 1 || parsedPoints > 100) {
    throw new QuizValidationError("Points must be a whole number between 1 and 100.");
  }

  const dynamicRaw = form.getAll("optionText");
  let optionLabels: string[];
  let correctIndex: number;

  if (dynamicRaw.length > 0) {
    // Reject blank entries in the middle or ensure correctIndex maps cleanly to the kept array
    const rawCorrectIndex = Number(String(form.get("correctIndex") ?? "0").trim());
    if (!Number.isInteger(rawCorrectIndex) || rawCorrectIndex < 0 || rawCorrectIndex >= dynamicRaw.length) {
      throw new QuizValidationError("Please select a valid correct option.");
    }
    const rawSelected = String(dynamicRaw[rawCorrectIndex] ?? "").trim();
    if (!rawSelected) {
      throw new QuizValidationError("The selected correct option cannot be empty.");
    }

    optionLabels = [];
    let mappedCorrectIndex = -1;
    for (let i = 0; i < dynamicRaw.length; i += 1) {
      const text = String(dynamicRaw[i] ?? "").trim();
      if (!text) continue;
      if (text.length > 300) {
        throw new QuizValidationError("Each option must be 300 characters or fewer.");
      }
      if (i === rawCorrectIndex) {
        mappedCorrectIndex = optionLabels.length;
      }
      optionLabels.push(text);
    }
    correctIndex = mappedCorrectIndex;
  } else {
    // Backward-compatible legacy optionA..optionD + correctOption A..D
    const legacyCorrect = String(form.get("correctOption") ?? "A").trim().toUpperCase();
    const legacyIdx = LEGACY_LABELS.indexOf(legacyCorrect as (typeof LEGACY_LABELS)[number]);
    if (legacyIdx === -1) {
      throw new QuizValidationError("Correct option is invalid.");
    }
    optionLabels = [];
    let mappedCorrectIndex = -1;
    for (let i = 0; i < LEGACY_LABELS.length; i += 1) {
      const label = LEGACY_LABELS[i];
      const text = String(form.get(`option${label}`) ?? "").trim();
      if (!text) {
        if (i === legacyIdx) {
          throw new QuizValidationError("The selected correct option cannot be empty.");
        }
        continue;
      }
      if (text.length > 300) {
        throw new QuizValidationError("Each option must be 300 characters or fewer.");
      }
      if (i === legacyIdx) {
        mappedCorrectIndex = optionLabels.length;
      }
      optionLabels.push(text);
    }
    correctIndex = mappedCorrectIndex;
  }

  if (optionLabels.length < MCQ_MIN_OPTIONS) {
    throw new QuizValidationError(`Add at least ${MCQ_MIN_OPTIONS} non-empty options.`);
  }
  if (optionLabels.length > MCQ_MAX_OPTIONS) {
    throw new QuizValidationError(`A question can have at most ${MCQ_MAX_OPTIONS} options.`);
  }
  if (correctIndex < 0 || correctIndex >= optionLabels.length) {
    throw new QuizValidationError("Please select a valid correct option.");
  }

  return {
    prompt,
    explanation,
    points: parsedPoints,
    options: optionLabels.map((label, index) => ({
      label,
      isCorrect: index === correctIndex,
      position: index + 1,
    })),
  };
}
