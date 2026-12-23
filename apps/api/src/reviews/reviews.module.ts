import { Module } from '@nestjs/common';

/**
 * Reviews.
 *
 * TODO(feature: reviews):
 * - POST /tasks/:id/reviews: only once the task is completed, only between the poster
 *   and the accepted worker, one review each way, rating 1 to 5.
 */
@Module({})
export class ReviewsModule {}
