import type { RatingSummary } from '@jouy/shared';
import type { PrismaService } from '../database/prisma.service';

/** Loads several people's ratings in one query, then looks each one up. */
export async function getRatings(
  prisma: PrismaService,
  userIds: string[],
): Promise<(userId: string) => RatingSummary> {
  const ratings = await prisma.review.groupBy({
    by: ['revieweeId'],
    where: { revieweeId: { in: userIds } },
    _avg: { rating: true },
    _count: true,
  });
  const byUser = new Map(ratings.map((rating) => [rating.revieweeId, rating]));
  return (userId) => {
    const rating = byUser.get(userId);
    return { averageRating: rating?._avg.rating ?? null, reviewCount: rating?._count ?? 0 };
  };
}
