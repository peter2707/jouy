import { z } from 'zod';

export const createReviewSchema = z.object({
  rating: z
    .int('Choose a rating')
    .min(1, 'Choose a rating from 1 to 5')
    .max(5, 'Choose a rating from 1 to 5'),
  comment: z
    .string()
    .trim()
    .min(1, 'Write a short comment')
    .max(1000, 'Use 1,000 characters or fewer'),
});
export type CreateReviewInput = z.infer<typeof createReviewSchema>;

export interface Review {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  /** Whether the person asking wrote it. */
  mine: boolean;
  reviewer: { name: string };
}
