"use client";

import React, { useId, useState } from "react";
import { CheckCircle2, HelpCircle, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 8;
const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;

const TEAL_BUTTON_STYLE = {
  color: "#ffffff",
  backgroundColor: "#0f766e",
  borderColor: "#0f766e",
} as const;

export interface EditableMcqOption {
  id: string;
  label: string;
  isCorrect: boolean;
}

export interface EditableMcqQuestion {
  id: string;
  prompt: string;
  points: number;
  explanation: string | null;
  options: EditableMcqOption[];
}

export function ModuleMcqBuilder({
  quizId,
  returnTo,
  isBn = false,
  mode = "create",
  questionId,
  initialPrompt = "",
  initialPoints = 1,
  initialExplanation = "",
  initialOptions,
  initialCorrectIndex = 0,
  onCancel,
}: {
  quizId: string;
  returnTo: string;
  isBn?: boolean;
  mode?: "create" | "edit";
  questionId?: string;
  initialPrompt?: string;
  initialPoints?: number;
  initialExplanation?: string | null;
  initialOptions?: string[];
  initialCorrectIndex?: number;
  onCancel?: () => void;
}) {
  const formId = useId();
  const isEdit = mode === "edit" && Boolean(questionId);

  const normalizedInitialOptions =
    initialOptions && initialOptions.length >= MIN_OPTIONS
      ? initialOptions.slice(0, MAX_OPTIONS)
      : ["", "", "", ""];

  const safeInitialCorrect =
    initialCorrectIndex >= 0 && initialCorrectIndex < normalizedInitialOptions.length
      ? initialCorrectIndex
      : 0;

  const [prompt, setPrompt] = useState<string>(initialPrompt);
  const [points, setPoints] = useState<string>(String(initialPoints));
  const [explanation, setExplanation] = useState<string>(initialExplanation ?? "");
  const [options, setOptions] = useState<string[]>(normalizedInitialOptions);
  const [correctIndex, setCorrectIndex] = useState<number>(safeInitialCorrect);
  const [clientError, setClientError] = useState<string | null>(null);

  const handleOptionChange = (index: number, value: string) => {
    setOptions((prev) => prev.map((item, idx) => (idx === index ? value : item)));
    if (clientError) setClientError(null);
  };

  const handleAddOption = () => {
    if (options.length >= MAX_OPTIONS) return;
    setOptions((prev) => [...prev, ""]);
  };

  const handleRemoveOption = (index: number) => {
    if (options.length <= MIN_OPTIONS) return;
    setOptions((prev) => prev.filter((_, idx) => idx !== index));
    setCorrectIndex((prev) => {
      if (prev === index) return 0;
      if (prev > index) return prev - 1;
      return prev;
    });
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const trimmed = options.map((o) => o.trim());
    const nonEmptyCount = trimmed.filter(Boolean).length;
    if (nonEmptyCount < MIN_OPTIONS) {
      event.preventDefault();
      setClientError(
        isBn
          ? `কমপক্ষে ${MIN_OPTIONS}টি অপশন পূরণ করুন।`
          : `Please fill in at least ${MIN_OPTIONS} answer options.`,
      );
      return;
    }
    if (!trimmed[correctIndex]) {
      event.preventDefault();
      setClientError(
        isBn
          ? "নির্বাচিত সঠিক উত্তরটি খালি রাখা যাবে না।"
          : "The selected correct answer option cannot be empty.",
      );
      return;
    }
    setClientError(null);
  };

  const actionUrl = isEdit
    ? `/api/admin/learning/quizzes/${quizId}/questions/${questionId}`
    : `/api/admin/learning/quizzes/${quizId}/questions`;

  return (
    <form
      action={actionUrl}
      className="panel-form space-y-5"
      method="post"
      onSubmit={handleSubmit}
    >
      {isEdit ? <input name="intent" type="hidden" value="update" /> : null}
      <input name="returnTo" type="hidden" value={returnTo} />
      <input name="correctIndex" type="hidden" value={String(correctIndex)} />

      {clientError ? (
        <div className="form-alert error" role="alert">
          {clientError}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_120px]">
        <label className="block space-y-1.5">
          <span>{isBn ? "প্রশ্ন *" : "Question *"}</span>
          <textarea
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-normal text-foreground placeholder:text-muted-foreground focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            maxLength={500}
            minLength={3}
            name="prompt"
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              isBn
                ? "যেমন: প্রতিদিন কত মিনিট ওয়ার্ম-আপ করা উচিত?"
                : "e.g., How many minutes of dynamic warm-up are recommended before intense exercise?"
            }
            required
            rows={2}
            value={prompt}
          />
        </label>

        <label className="block space-y-1.5">
          <span>{isBn ? "পয়েন্ট" : "Points"}</span>
          <input
            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal text-foreground focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            max={100}
            min={1}
            name="points"
            onChange={(e) => setPoints(e.target.value)}
            type="number"
            value={points}
          />
        </label>
      </div>

      {/* Dynamic Multi-Option Choices */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-foreground">
              {isBn ? "উত্তরের অপশনসমূহ *" : "Answer options *"}
            </p>
            <p className="text-xs font-normal text-muted-foreground">
              {isBn
                ? "সঠিক উত্তরের পাশের রেডিও বাটনে ক্লিক করে চিহ্নিত করুন (২–৮টি অপশন)।"
                : "Select the radio button beside the true / correct answer (2 to 8 options)."}
            </p>
          </div>
          <button
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-secondary/60 px-3 text-xs font-semibold text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
            disabled={options.length >= MAX_OPTIONS}
            onClick={handleAddOption}
            type="button"
          >
            <Plus className="size-3.5" />
            <span>{isBn ? "অপশন যোগ করুন" : "Add option"}</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {options.map((value, index) => {
            const isCorrect = index === correctIndex;
            const letter = OPTION_LETTERS[index] ?? String(index + 1);
            return (
              <div
                className={cn(
                  "flex flex-wrap items-center gap-2.5 rounded-xl border p-2.5 transition-colors sm:flex-nowrap",
                  isCorrect
                    ? "border-emerald-500/80 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/30"
                    : "border-border bg-card",
                )}
                key={`opt-${formId}-${index}`}
              >
                <label className="flex shrink-0 cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-xs font-semibold">
                  <input
                    aria-label={
                      isBn
                        ? `অপশন ${letter} সঠিক উত্তর`
                        : `Mark option ${letter} as correct answer`
                    }
                    checked={isCorrect}
                    className="size-4 accent-emerald-600"
                    name={`correctRadio-${formId}`}
                    onChange={() => {
                      setCorrectIndex(index);
                      if (clientError) setClientError(null);
                    }}
                    type="radio"
                  />
                  <span
                    className={cn(
                      "inline-flex size-6 items-center justify-center rounded-md text-[11px] font-bold",
                      isCorrect
                        ? "bg-emerald-600 text-white"
                        : "bg-secondary text-foreground/80",
                    )}
                  >
                    {letter}
                  </span>
                </label>

                <input
                  aria-label={isBn ? `অপশন ${letter}` : `Option ${letter}`}
                  className="h-9 min-w-[160px] flex-1 rounded-lg border border-border bg-background px-3 text-sm font-normal text-foreground placeholder:text-muted-foreground focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  maxLength={300}
                  name="optionText"
                  onChange={(e) => handleOptionChange(index, e.target.value)}
                  placeholder={isBn ? `অপশন ${letter} লিখুন...` : `Write option ${letter}...`}
                  required={index < MIN_OPTIONS || isCorrect}
                  type="text"
                  value={value}
                />

                {isCorrect ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-600/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200">
                    <CheckCircle2 className="size-3" />
                    <span>{isBn ? "সঠিক উত্তর" : "Correct answer"}</span>
                  </span>
                ) : null}

                <button
                  aria-label={isBn ? `অপশন ${letter} মুছুন` : `Remove option ${letter}`}
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                  disabled={options.length <= MIN_OPTIONS}
                  onClick={() => handleRemoveOption(index)}
                  title={isBn ? "অপশন মুছুন" : "Remove option"}
                  type="button"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <label className="block space-y-1.5">
        <span>{isBn ? "ব্যাখ্যা (ঐচ্ছিক)" : "Explanation (optional)"}</span>
        <textarea
          className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-normal text-foreground placeholder:text-muted-foreground focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          maxLength={2000}
          name="explanation"
          onChange={(e) => setExplanation(e.target.value)}
          placeholder={
            isBn
              ? "শিক্ষার্থীকে সঠিক উত্তরের ব্যাখ্যা দেখাতে চাইলে এখানে লিখুন..."
              : "Shown to learners after they submit the assignment to explain why the answer is correct..."
          }
          rows={2}
          value={explanation}
        />
      </label>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
        {isEdit && onCancel ? (
          <button
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-secondary/60 px-4 text-xs font-semibold text-foreground transition-colors hover:bg-secondary"
            onClick={onCancel}
            type="button"
          >
            <X className="size-3.5" />
            <span>{isBn ? "বাতিল" : "Cancel"}</span>
          </button>
        ) : null}
        <button
          className="inline-flex h-10 items-center gap-2 rounded-xl border px-5 text-sm font-semibold shadow-xs transition-opacity hover:opacity-95"
          style={TEAL_BUTTON_STYLE}
          type="submit"
        >
          {isEdit ? <Save className="size-4" /> : <Plus className="size-4" />}
          <span>
            {isEdit
              ? isBn
                ? "পরিবর্তন সংরক্ষণ করুন"
                : "Save changes"
              : isBn
                ? "প্রশ্ন যোগ করুন"
                : "Add question"}
          </span>
        </button>
      </div>
    </form>
  );
}

export function ModuleMcqQuestionList({
  quizId,
  questions,
  returnTo,
  isBn = false,
}: {
  quizId: string;
  questions: EditableMcqQuestion[];
  returnTo: string;
  isBn?: boolean;
}) {
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);

  if (questions.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-secondary/20 px-4 py-10 text-center">
        <HelpCircle className="mx-auto size-7 text-muted-foreground/70" />
        <p className="mt-2 text-xs text-muted-foreground">
          {isBn
            ? "এখনো কোনো প্রশ্ন যোগ করা হয়নি। উপরের ফর্ম থেকে প্রথম প্রশ্ন যোগ করুন।"
            : "No questions yet. Use the question builder above to add your first MCQ question."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {questions.map((question, qIdx) => {
        const isEditing = editingQuestionId === question.id;

        if (isEditing) {
          const initialCorrectIdx = Math.max(
            0,
            question.options.findIndex((option) => option.isCorrect),
          );
          return (
            <article
              className="overflow-hidden rounded-xl border-2 border-teal-500/80 bg-card shadow-sm"
              key={question.id}
            >
              <div className="flex items-center justify-between gap-2 border-b border-border bg-teal-50/70 px-4 py-3 dark:bg-teal-950/35">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 items-center rounded-md bg-teal-600 px-1.5 text-[10px] font-bold text-white">
                    Q{qIdx + 1}
                  </span>
                  <span className="text-xs font-semibold text-foreground">
                    {isBn
                      ? `প্রশ্ন ${qIdx + 1} সম্পাদনা করছেন`
                      : `Editing question Q${qIdx + 1}`}
                  </span>
                </div>
                <button
                  aria-label={isBn ? "সম্পাদনা বন্ধ করুন" : "Close editor"}
                  className="inline-flex size-7 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  onClick={() => setEditingQuestionId(null)}
                  type="button"
                >
                  <X className="size-3.5" />
                </button>
              </div>
              <div className="p-4">
                <ModuleMcqBuilder
                  initialCorrectIndex={initialCorrectIdx}
                  initialExplanation={question.explanation}
                  initialOptions={question.options.map((option) => option.label)}
                  initialPoints={question.points}
                  initialPrompt={question.prompt}
                  isBn={isBn}
                  mode="edit"
                  onCancel={() => setEditingQuestionId(null)}
                  questionId={question.id}
                  quizId={quizId}
                  returnTo={returnTo}
                />
              </div>
            </article>
          );
        }

        return (
          <article
            className="rounded-xl border border-border bg-card p-4 shadow-2xs"
            key={question.id}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-5 items-center rounded-md bg-teal-600/10 px-1.5 text-[10px] font-bold text-teal-800 dark:bg-teal-400/20 dark:text-teal-200">
                    Q{qIdx + 1}
                  </span>
                  <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                    {question.points}{" "}
                    {isBn ? "পয়েন্ট" : question.points === 1 ? "pt" : "pts"}
                  </span>
                </div>
                <p className="text-sm font-semibold leading-snug text-foreground">
                  {question.prompt}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-border bg-secondary/60 px-2.5 text-[11px] font-semibold text-foreground transition-colors hover:border-teal-500/60 hover:bg-teal-50 hover:text-teal-800 dark:hover:bg-teal-950/40 dark:hover:text-teal-200"
                  onClick={() => setEditingQuestionId(question.id)}
                  type="button"
                >
                  <Pencil className="size-3" />
                  <span>{isBn ? "সম্পাদনা" : "Edit"}</span>
                </button>

                <form
                  action={`/api/admin/learning/quizzes/${quizId}/questions/${question.id}`}
                  method="post"
                >
                  <input name="intent" type="hidden" value="delete" />
                  <input name="returnTo" type="hidden" value={returnTo} />
                  <button
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
                    type="submit"
                  >
                    <Trash2 className="size-3" />
                    <span>{isBn ? "মুছুন" : "Delete"}</span>
                  </button>
                </form>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {question.options.map((option, oIdx) => (
                <div
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs",
                    option.isCorrect
                      ? "border-emerald-400 bg-emerald-50/75 font-medium text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/35 dark:text-emerald-100"
                      : "border-border bg-secondary/25 text-foreground/85",
                  )}
                  key={option.id}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        "inline-flex size-5 shrink-0 items-center justify-center rounded text-[10px] font-bold",
                        option.isCorrect
                          ? "bg-emerald-600 text-white"
                          : "bg-secondary text-muted-foreground",
                      )}
                    >
                      {OPTION_LETTERS[oIdx] ?? oIdx + 1}
                    </span>
                    <span className="truncate">{option.label}</span>
                  </span>
                  {option.isCorrect ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-600/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:text-emerald-200">
                      <CheckCircle2 className="size-3" />
                      <span>{isBn ? "সঠিক" : "Correct"}</span>
                    </span>
                  ) : null}
                </div>
              ))}
            </div>

            {question.explanation ? (
              <p className="mt-2.5 rounded-lg bg-secondary/40 px-3 py-2 text-xs font-normal text-muted-foreground">
                <strong className="font-semibold text-foreground/80">
                  {isBn ? "ব্যাখ্যা: " : "Explanation: "}
                </strong>
                {question.explanation}
              </p>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
