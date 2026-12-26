export const CURRENCIES = ['USD', 'KHR'] as const;
export type Currency = (typeof CURRENCIES)[number];

export const TASK_STATUSES = ['open', 'assigned', 'completed', 'cancelled'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const OFFER_STATUSES = ['pending', 'accepted', 'declined', 'withdrawn'] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const USER_ROLES = ['poster', 'worker', 'both'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Khmer, English and Simplified Chinese. */
export const LANGUAGES = ['km', 'en', 'zh'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Where Jouy works. Adding one also needs its map limits, currency and time zone. */
export const COUNTRIES = ['KH'] as const;
export type Country = (typeof COUNTRIES)[number];
