import { Module } from '@nestjs/common';

/**
 * Offers.
 *
 * TODO(feature: offers):
 * - POST /tasks/:id/offers: a worker offers on an open task (not their own task).
 * - GET /tasks/:id/offers: poster only.
 * - POST /offers/:id/accept: poster only. In one transaction, accept this offer,
 *   decline the others and set the task to assigned.
 * - POST /offers/:id/withdraw: the worker who made it, while pending.
 */
@Module({})
export class OffersModule {}
