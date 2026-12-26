import { z } from 'zod';
import { CURRENCIES, type Currency, type OfferStatus } from './constants';
import { amountSchema } from './money';
import type { PersonSummary } from './person';

export const createOfferSchema = z.object({
  /** US dollars in cents, riel as whole riel. */
  amount: amountSchema,
  currency: z.enum(CURRENCIES, 'Choose US dollars or riel'),
  message: z
    .string()
    .trim()
    .min(1, 'Write a short message')
    .max(500, 'Use 500 characters or fewer'),
});
export type CreateOfferInput = z.infer<typeof createOfferSchema>;

/** A worker's own offer. */
export interface Offer {
  id: string;
  amount: number;
  currency: Currency;
  message: string;
  status: OfferStatus;
  createdAt: string;
}

/** An offer as the task's poster sees it. Name only, never the worker's email. */
export interface ReceivedOffer extends Offer {
  worker: { id: string; hasProfile: boolean } & PersonSummary;
}

/** What the signed-in person is to a task, so the website knows which controls to show. */
export interface TaskViewer {
  isPoster: boolean;
  poster: PersonSummary;
  myOffer: Offer | null;
  /** The poster edited the open task after this person's offer. */
  changedSinceOffer: boolean;
}
