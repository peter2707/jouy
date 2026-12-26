import { z } from 'zod';
import { locationFields } from './location';
import { MAX_RADIUS_KM, type Category } from './task';

export const workerProfileSchema = z.object({
  /** Category slugs, such as "cleaning", so skills can be shown in any language. */
  skills: z
    .array(z.string().max(50))
    .min(1, 'Choose at least one skill')
    .max(50)
    .transform((slugs) => [...new Set(slugs)]),
  bio: z.string().trim().max(500, 'Use 500 characters or fewer'),
  ...locationFields,
  serviceRadiusKm: z
    .int('Choose how far you will travel')
    .min(1, 'Choose how far you will travel')
    .max(MAX_RADIUS_KM, 'Choose how far you will travel'),
});

/** A person's own profile. Only they see where their work area is, and only to about 1 km. */
export type WorkerProfile = z.infer<typeof workerProfileSchema>;

/** The average of someone's reviews. Null until they have one. */
export interface RatingSummary {
  averageRating: number | null;
  reviewCount: number;
}

/** A worker as other signed-in people see them: no email, and no location. */
export interface PublicWorker extends RatingSummary {
  name: string;
  skills: Omit<Category, 'id'>[];
  bio: string;
  serviceRadiusKm: number;
}

/** Whether someone chose "50 km +". */
export const travelsAnywhere = (serviceRadiusKm: number) => serviceRadiusKm >= MAX_RADIUS_KM;
