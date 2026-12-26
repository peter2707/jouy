import { z } from 'zod';
import { LANGUAGES, USER_ROLES } from './constants';

/** The average of someone's reviews. Null until they have one. */
export interface RatingSummary {
  averageRating: number | null;
  reviewCount: number;
}

/** Someone as other signed-in people see them: never their email. */
export interface PersonSummary extends RatingSummary {
  id: string;
  name: string;
  /** Works for about an hour. Null shows the default picture. */
  photoUrl: string | null;
}

/** What people change about their own account. Send only what changes. */
export const updateAccountSchema = z.object({
  role: z.enum(USER_ROLES, 'Choose how you will use Jouy').optional(),
  /** For emails. */
  language: z.enum(LANGUAGES, 'Choose a language').optional(),
  emailUpdates: z.boolean().optional(),
});
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;

/** From the link at the bottom of an email. */
export const unsubscribeSchema = z.object({ person: z.uuid(), signature: z.string().max(100) });
export type UnsubscribeInput = z.infer<typeof unsubscribeSchema>;
