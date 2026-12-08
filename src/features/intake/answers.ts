import type { IntakeAnswer, IntakeField, IntakeQuestion } from "@/shared/types/api";

/** The languages everybody is asked about; more can be added to them. */
export const LANGUAGE_ROWS = ["uz", "ru", "en"];

/** The same visibility rules the server applies before it checks an answer. */
function isShown(field: IntakeField, answer: IntakeAnswer): boolean {
  if (field.shown_if) {
    return field.shown_if.values.includes(String(answer[field.shown_if.field] ?? ""));
  }
  if (field.shown_unless) {
    const other = answer[field.shown_unless.field];
    return Boolean(other) && !field.shown_unless.values.includes(String(other));
  }
  return true;
}

/**
 * The fields on screen for this answer.
 *
 * Where fields answer the question instead of each other, the first is drawn
 * until another is in the answer: `{ target_role: "" }` is somebody who has
 * opened the search and not chosen yet.
 */
export function visibleFields(question: IntakeQuestion, answer: IntakeAnswer): IntakeField[] {
  if (question.one_of.length > 0) {
    const [first, ...others] = question.fields;
    return [others.find((field) => field.id in answer) ?? first];
  }
  return question.fields.filter((field) => isShown(field, answer));
}

function isFilled(field: IntakeField, answer: IntakeAnswer): boolean {
  const value = answer[field.id];
  if (field.kind === "LANGUAGES") {
    const levels = (value ?? {}) as Record<string, string>;
    return [...LANGUAGE_ROWS, ...Object.keys(levels)].every((code) => levels[code]);
  }
  if (Array.isArray(value)) return value.length > 0;
  return typeof value === "string" && value.trim() !== "";
}

export function isReady(question: IntakeQuestion, answer: IntakeAnswer): boolean {
  return visibleFields(question, answer).every(
    (field) => !field.required || isFilled(field, answer),
  );
}

/** Nothing on screen but single choices, so the last tap can also continue. */
export function isOneTap(question: IntakeQuestion, answer: IntakeAnswer): boolean {
  return visibleFields(question, answer).every((field) => field.kind === "SINGLE");
}

/** Set a field, and forget what was said about its previous value. */
export function withField(
  question: IntakeQuestion,
  answer: IntakeAnswer,
  fieldId: string,
  value: IntakeAnswer[string],
): IntakeAnswer {
  const next = { ...answer, [fieldId]: value };
  for (const field of question.fields) {
    const dependsOn = field.shown_if?.field ?? field.shown_unless?.field;
    if (dependsOn === fieldId && answer[fieldId] !== value) delete next[field.id];
  }
  return next;
}
