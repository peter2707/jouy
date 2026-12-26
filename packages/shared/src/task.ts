import { z } from 'zod';
import { CURRENCIES, type Currency, type TaskStatus } from './constants';
import { locationFields } from './location';
import { amountSchema } from './money';
import type { Photo } from './photo';

/** The furthest a worker can choose. It means "this far or more", see travelsAnywhere. */
export const MAX_RADIUS_KM = 50;

/** Further than any two places in Cambodia, so a search with it finds the whole country. */
export const ANYWHERE_KM = 1000;

// Cambodia is UTC+7 all year. Dates are YYYY-MM-DD, so they compare correctly as text.
const todayInCambodia = () => new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, 'Use at least 5 characters')
    .max(100, 'Use 100 characters or fewer'),
  description: z.string().trim().max(2000, 'Use 2,000 characters or fewer'),
  categoryId: z.uuid('Choose a category'),
  /** US dollars in cents, riel as whole riel. */
  budgetAmount: amountSchema,
  currency: z.enum(CURRENCIES, 'Choose US dollars or riel'),
  ...locationFields,
  /** The general area. Everyone sees it. */
  addressText: z.string().trim().min(1, 'Enter the area').max(200, 'Use 200 characters or fewer'),
  /** Only the poster and the accepted worker see it. */
  address: z.string().trim().min(1, 'Enter the address').max(200, 'Use 200 characters or fewer'),
  dueDate: z.iso
    .date('Enter a date')
    .refine((date) => date > todayInCambodia(), 'Choose a date after today')
    .optional(),
});
export type CreateTaskInput = z.infer<typeof createTaskSchema>;

/** Exactly where the work is. */
export interface TaskPlace {
  /** Null for tasks posted before addresses were asked for. */
  address: string | null;
  latitude: number;
  longitude: number;
}

/** The query string of GET /tasks, so every value arrives as text. */
export const nearbyTasksSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce
    .number()
    .positive()
    .default(10)
    .transform((km) => Math.min(km, ANYWHERE_KM)),
  /** A category slug, such as "cleaning". */
  category: z.string().max(50).optional(),
  /** Words to look for. */
  q: z.string().trim().max(100).optional(),
});
export type NearbyTasksQuery = z.infer<typeof nearbyTasksSchema>;

export interface Category {
  id: string;
  slug: string;
  nameEn: string;
  nameKm: string;
  nameZh: string;
}

export interface TaskSummary {
  id: string;
  title: string;
  budgetAmount: number;
  currency: Currency;
  status: TaskStatus;
  dueDate: string | null;
  createdAt: string;
  category: Omit<Category, 'id'>;
}

/** One task in a list, with its photos. */
export interface ListedTask extends TaskSummary {
  photos: Photo[];
}

/** A task in its poster's own list. */
export interface MyTask extends ListedTask {
  /** Offers waiting for an answer. */
  pendingOffers: number;
  unreadMessages: number;
  /** False once an offer has been accepted: the worker's chat and reviews belong to them too. */
  canDelete: boolean;
}

export interface NearbyTask extends ListedTask {
  /** Rounded to a whole kilometre, so it can't be used to work out an exact address. */
  distanceKm: number;
}

export interface TaskDetail extends TaskSummary {
  description: string;
  addressText: string;
  /** Rounded to about 1 km. Anyone can open a task, and it may be someone's home. */
  approximateLocation: { latitude: number; longitude: number };
  photos: Photo[];
  /** Name only, never the email. */
  poster: { name: string };
}
