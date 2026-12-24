// Types and validation shared by the API and the website, so both agree on the rules.

export * from './constants';
export { registerSchema, type RegisterInput } from './register';
export type { ZodType } from 'zod';

// TODO(feature: post a task), see docs/first-feature.md:
// add a zod schema for creating a task (title, description, categoryId, budgetAmount,
// currency, latitude, longitude, addressText, dueDate) and export its inferred type.
