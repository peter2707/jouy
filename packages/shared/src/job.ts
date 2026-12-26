import { z } from 'zod';
import type { Offer } from './offer';
import type { PersonSummary } from './person';
import type { ListedTask } from './task';

/** A task someone has made an offer on, in their own list of jobs. */
export interface MyJob extends ListedTask {
  offer: Pick<Offer, 'amount' | 'currency' | 'status'>;
  poster: PersonSummary;
  unreadMessages: number;
  /** Accepted, and they haven't opened the task since. */
  justAccepted: boolean;
}

/** How many tasks have something new, for the bar at the top of every page. */
export interface Updates {
  /** Tasks they posted, with a new offer or message. */
  tasks: number;
  /** Jobs they do, newly accepted or with a new message. */
  jobs: number;
}

export const seenSchema = z.object({
  /** When the newest thing on their screen was made. Null if there was nothing yet. */
  at: z.iso.datetime().nullable(),
});
export type SeenInput = z.infer<typeof seenSchema>;
