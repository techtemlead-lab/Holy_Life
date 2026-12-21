import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { learningReturnPath } from "../src/lib/learning/api";
import {
  parseMcqQuestionForm,
  QuizValidationError,
  scoreQuiz,
} from "../src/lib/learning/quiz";

const read = (filePath: string) => fs.readFileSync(filePath, "utf8");

test("parseMcqQuestionForm parses 2-option, 4-option, and 6-option dynamic MCQs cleanly", () => {
  const form2 = new FormData();
  form2.set("prompt", "Warm-up reduces injury risk.");
  form2.set("points", "2");
  form2.set("explanation", "Warm muscles respond more safely.");
  form2.append("optionText", "True");
  form2.append("optionText", "False");
  form2.set("correctIndex", "0");
  const parsed2 = parseMcqQuestionForm(form2);
  assert.equal(parsed2.prompt, "Warm-up reduces injury risk.");
  assert.equal(parsed2.points, 2);
  assert.equal(parsed2.explanation, "Warm muscles respond more safely.");
  assert.equal(parsed2.options.length, 2);
  assert.deepEqual(
    parsed2.options.map((o) => ({ label: o.label, isCorrect: o.isCorrect, position: o.position })),
    [
      { label: "True", isCorrect: true, position: 1 },
      { label: "False", isCorrect: false, position: 2 },
    ],
  );

  // 6 options with a blank middle slot -> correctIndex remaps cleanly to non-empty index
  const form6 = new FormData();
  form6.set("prompt", "Which habit supports recovery best?");
  ["Sleep", "", "Hydration", "Mobility", "Nutrition", "Rest days"].forEach((opt) =>
    form6.append("optionText", opt),
  );
  form6.set("correctIndex", "2"); // "Hydration"
  const parsed6 = parseMcqQuestionForm(form6);
  assert.equal(parsed6.options.length, 5);
  assert.equal(parsed6.options.filter((o) => o.isCorrect).length, 1);
  assert.equal(parsed6.options.find((o) => o.isCorrect)?.label, "Hydration");
  assert.equal(parsed6.options.find((o) => o.isCorrect)?.position, 2);

  // Legacy optionA..optionD compatibility
  const legacy = new FormData();
  legacy.set("prompt", "What is normal resting pulse?");
  legacy.set("optionA", "20-30 bpm");
  legacy.set("optionB", "60-100 bpm");
  legacy.set("optionC", "140-160 bpm");
  legacy.set("optionD", "180-200 bpm");
  legacy.set("correctOption", "B");
  const parsedLegacy = parseMcqQuestionForm(legacy);
  assert.equal(parsedLegacy.options.length, 4);
  assert.equal(parsedLegacy.options.find((o) => o.isCorrect)?.label, "60-100 bpm");
});

test("parseMcqQuestionForm rejects invalid prompts, option counts, points, and out-of-range answers", () => {
  const shortPrompt = new FormData();
  shortPrompt.set("prompt", "Hi");
  shortPrompt.append("optionText", "A");
  shortPrompt.append("optionText", "B");
  shortPrompt.set("correctIndex", "0");
  assert.throws(() => parseMcqQuestionForm(shortPrompt), QuizValidationError);

  const oneOption = new FormData();
  oneOption.set("prompt", "Valid question?");
  oneOption.append("optionText", "Only one");
  oneOption.set("correctIndex", "0");
  assert.throws(() => parseMcqQuestionForm(oneOption), QuizValidationError);

  const nineOptions = new FormData();
  nineOptions.set("prompt", "Too many options?");
  for (let i = 1; i <= 9; i += 1) nineOptions.append("optionText", `Choice ${i}`);
  nineOptions.set("correctIndex", "0");
  assert.throws(() => parseMcqQuestionForm(nineOptions), QuizValidationError);

  const badCorrectIdx = new FormData();
  badCorrectIdx.set("prompt", "Out of bounds?");
  badCorrectIdx.append("optionText", "Yes");
  badCorrectIdx.append("optionText", "No");
  badCorrectIdx.set("correctIndex", "5");
  assert.throws(() => parseMcqQuestionForm(badCorrectIdx), QuizValidationError);

  const emptySelected = new FormData();
  emptySelected.set("prompt", "Empty selected option?");
  emptySelected.append("optionText", "Yes");
  emptySelected.append("optionText", "No");
  emptySelected.append("optionText", "   ");
  emptySelected.set("correctIndex", "2");
  assert.throws(() => parseMcqQuestionForm(emptySelected), QuizValidationError);

  const badPoints = new FormData();
  badPoints.set("prompt", "Invalid points?");
  badPoints.set("points", "0");
  badPoints.append("optionText", "Yes");
  badPoints.append("optionText", "No");
  badPoints.set("correctIndex", "0");
  assert.throws(() => parseMcqQuestionForm(badPoints), QuizValidationError);
});

test("scoreQuiz calculates weighted percentage scores accurately", () => {
  const result = scoreQuiz([
    { points: 2, selectedOptionId: "optA", correctOptionId: "optA" },
    { points: 3, selectedOptionId: "optX", correctOptionId: "optB" },
    { points: 5, selectedOptionId: "optC", correctOptionId: "optC" },
  ]);
  assert.deepEqual(result, { earnedPoints: 7, totalPoints: 10, score: 70 });

  assert.deepEqual(scoreQuiz([]), { earnedPoints: 0, totalPoints: 0, score: 0 });
});

test("learningReturnPath allows content/assessments paths and blocks open redirects", () => {
  const makeForm = (val: string) => {
    const f = new FormData();
    f.set("returnTo", val);
    return f;
  };
  assert.equal(
    learningReturnPath(
      makeForm("/admin/learning/courses/content?courseId=c1&moduleId=m1&quizId=q1&panel=quiz"),
      "/admin/learning/assessments",
    ),
    "/admin/learning/courses/content?courseId=c1&moduleId=m1&quizId=q1&panel=quiz",
  );
  assert.equal(
    learningReturnPath(makeForm("/admin/learning/assessments/quiz123"), "/admin/learning/assessments"),
    "/admin/learning/assessments/quiz123",
  );
  assert.equal(
    learningReturnPath(makeForm("https://evil.example/phish"), "/admin/learning/assessments"),
    "/admin/learning/assessments",
  );
  assert.equal(
    learningReturnPath(makeForm("//evil.example/phish"), "/admin/learning/assessments"),
    "/admin/learning/assessments",
  );
});

test("admin quiz APIs enforce CSRF, RBAC, ownership, and audit logging", () => {
  const createQuiz = read("src/app/api/admin/learning/quizzes/route.ts");
  assert.match(createQuiz, /assertSameOrigin\(request\)/);
  assert.match(createQuiz, /learning\.assessments\.quiz\.manage/);
  assert.match(createQuiz, /learning\.courses\.lesson\.manage/);
  assert.match(createQuiz, /id: moduleId, courseId/);
  assert.match(createQuiz, /writeAuditLog\(/);
  assert.match(createQuiz, /targetType:\s*"Quiz"/);

  const createQuestion = read("src/app/api/admin/learning/quizzes/[quizId]/questions/route.ts");
  assert.match(createQuestion, /assertSameOrigin\(request\)/);
  assert.match(createQuestion, /parseMcqQuestionForm\(form\)/);
  assert.match(createQuestion, /_max:\s*\{\s*position:\s*true\s*\}/);
  assert.match(createQuestion, /writeAuditLog\(/);

  const manageQuestion = read(
    "src/app/api/admin/learning/quizzes/[quizId]/questions/[questionId]/route.ts",
  );
  assert.match(manageQuestion, /assertSameOrigin\(request\)/);
  assert.match(manageQuestion, /id: questionId, quizId/);
  assert.match(manageQuestion, /intent === "delete"/);
  assert.match(manageQuestion, /writeAuditLog\(/);

  const updateStatus = read("src/app/api/admin/learning/quizzes/[quizId]/status/route.ts");
  assert.match(updateStatus, /assertSameOrigin\(request\)/);
  assert.match(updateStatus, /intent === "delete"/);
  assert.match(updateStatus, /writeAuditLog\(/);
});

test("content studio, assessments detail, classroom shell, and quiz page wire editable module MCQ assignments", () => {
  const builder = read("src/components/learning/module-mcq-builder.tsx");
  assert.match(builder, /mode = "create"/);
  assert.match(builder, /value="update"/);
  assert.match(builder, /Save changes/);
  assert.match(builder, /ModuleMcqQuestionList/);
  assert.match(builder, /setEditingQuestionId/);
  assert.match(builder, /useId\(\)/);

  const content = read("src/app/admin/learning/courses/content/page.tsx");
  assert.match(content, /ModuleMcqBuilder/);
  assert.match(content, /ModuleMcqQuestionList/);
  assert.match(content, /panel: "add-quiz"/);
  assert.match(content, /panel: "quiz"/);
  assert.match(content, /Add module completion MCQ/);

  const assessments = read("src/app/admin/learning/assessments/page.tsx");
  assert.match(assessments, /Edit questions/);

  const detail = read("src/app/admin/learning/assessments/[quizId]/page.tsx");
  assert.match(detail, /ModuleMcqBuilder/);
  assert.match(detail, /ModuleMcqQuestionList/);
  assert.doesNotMatch(detail, /ManagementModeTabs/);

  const shell = read("src/components/learning/course-classroom-shell.tsx");
  assert.match(shell, /Module assignment/);
  assert.match(shell, /Take module assignment/);

  const quizPage = read("src/app/courses/[slug]/quiz/[quizId]/page.tsx");
  assert.match(quizPage, /getCourseEnrollmentPaymentAccess/);
  assert.match(quizPage, /access\.allowed/);
  assert.doesNotMatch(quizPage, /option\.isCorrect/);
});
