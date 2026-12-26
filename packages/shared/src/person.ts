import { z } from 'zod';
import { USER_ROLES } from './constants';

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

export const changeRoleSchema = z.object({
  role: z.enum(USER_ROLES, 'Choose how you will use Jouy'),
});
export type ChangeRoleInput = z.infer<typeof changeRoleSchema>;
