import type { Currency } from '@jouy/shared';

export type FormErrors = Partial<Record<string, string>>;

/** One problem as the API reports it. */
export interface FieldProblem {
  field: string;
  message: string;
}

/** Turns a failed schema check into the same shape the API uses. */
export const toProblems = (issues: { path: PropertyKey[]; message: string }[]): FieldProblem[] =>
  issues.map((issue) => ({ field: String(issue.path[0]), message: issue.message }));

/** Keeps the first problem for each field. */
export function toErrors(problems: FieldProblem[]): FormErrors {
  const errors: FormErrors = {};
  for (const { field, message } of problems) {
    errors[field] ??= message;
  }
  return errors;
}

/** The message for text that parseMoney couldn't read. */
export const moneyHint = (currency: Currency) =>
  currency === 'USD' ? 'Enter an amount, such as 12.50' : 'Enter whole riel, such as 50,000';
