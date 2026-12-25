import { z } from 'zod';
import { COUNTRIES, LANGUAGES, USER_ROLES } from './constants';

// What a person chooses the first time they sign in. Their email and id come from the
// verified token, never from this form.
export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(80, 'Use 80 characters or fewer'),
  role: z.enum(USER_ROLES, 'Choose how you will use Jouy'),
  language: z.enum(LANGUAGES, 'Choose a language'),
  country: z.enum(COUNTRIES, 'Choose a country'),
});
export type RegisterInput = z.infer<typeof registerSchema>;
