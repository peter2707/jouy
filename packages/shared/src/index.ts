// Types and validation shared by the API and the website, so both agree on the rules.

export const CURRENCIES = ['USD', 'KHR'] as const;
export type Currency = (typeof CURRENCIES)[number];

export const TASK_STATUSES = ['open', 'assigned', 'completed', 'cancelled'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const OFFER_STATUSES = ['pending', 'accepted', 'declined', 'withdrawn'] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const USER_ROLES = ['poster', 'worker', 'both'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const LANGUAGES = ['km', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

// TODO(feature: post a task), see docs/first-feature.md:
// add a zod schema for creating a task (title, description, categoryId, budgetAmount,
// currency, latitude, longitude, addressText, dueDate) and export its inferred type.
