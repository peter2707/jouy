import { z } from 'zod';
import { CURRENCIES, type Currency, type TaskStatus } from './constants';

// A rough box around Cambodia. It lets in a little of the neighbouring countries.
export const CAMBODIA_BOUNDS = { south: 9.9, north: 14.7, west: 102.3, east: 107.7 };

export const MAX_RADIUS_KM = 50;

// Cambodia is UTC+7 all year. Dates are YYYY-MM-DD, so they compare correctly as text.
const todayInCambodia = () => new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);

const OUTSIDE = 'Choose a place in Cambodia';

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, 'Use at least 5 characters')
    .max(100, 'Use 100 characters or fewer'),
  description: z.string().trim().max(2000, 'Use 2,000 characters or fewer'),
  categoryId: z.uuid('Choose a category'),
  /** US dollars in cents, riel as whole riel. */
  budgetAmount: z
    .int('Enter a whole number')
    .positive('Enter a budget above 0')
    .max(2_147_483_647, 'Enter a smaller budget'), // the largest value the column holds
  currency: z.enum(CURRENCIES, 'Choose US dollars or riel'),
  latitude: z
    .number('Enter a latitude, or use your location')
    .min(CAMBODIA_BOUNDS.south, OUTSIDE)
    .max(CAMBODIA_BOUNDS.north, OUTSIDE),
  longitude: z
    .number('Enter a longitude, or use your location')
    .min(CAMBODIA_BOUNDS.west, OUTSIDE)
    .max(CAMBODIA_BOUNDS.east, OUTSIDE),
  addressText: z.string().trim().min(1, 'Enter the area').max(200, 'Use 200 characters or fewer'),
  dueDate: z.iso
    .date('Enter a date')
    .refine((date) => date > todayInCambodia(), 'Choose a date after today')
    .optional(),
});
export type CreateTaskInput = z.infer<typeof createTaskSchema>;

/** The query string of GET /tasks, so every value arrives as text. */
export const nearbyTasksSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce
    .number()
    .positive()
    .default(10)
    .transform((km) => Math.min(km, MAX_RADIUS_KM)),
  /** A category slug, such as "cleaning". */
  category: z.string().max(50).optional(),
});
export type NearbyTasksQuery = z.infer<typeof nearbyTasksSchema>;

export interface Category {
  id: string;
  slug: string;
  nameEn: string;
  nameKm: string;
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

export interface NearbyTask extends TaskSummary {
  /** Rounded to a whole kilometre, so it can't be used to work out an exact address. */
  distanceKm: number;
}

export interface TaskDetail extends TaskSummary {
  description: string;
  addressText: string;
  /** Rounded to about 1 km. Anyone can open a task, and it may be someone's home. */
  approximateLocation: { latitude: number; longitude: number };
  /** Name only, never the email. */
  poster: { name: string };
}
