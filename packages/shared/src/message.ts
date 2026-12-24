import { z } from 'zod';

export const createMessageSchema = z.object({
  body: z.string().trim().min(1, 'Write a message').max(1000, 'Use 1,000 characters or fewer'),
});
export type CreateMessageInput = z.infer<typeof createMessageSchema>;

export interface Message {
  id: string;
  body: string;
  createdAt: string;
  /** Whether the person asking wrote it. */
  mine: boolean;
  sender: { name: string };
}
