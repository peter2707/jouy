import { Injectable, Logger } from '@nestjs/common';
import type { PersonSummary } from '@jouy/shared';
import { PrismaService } from '../database/prisma.service';
import { PhotoStorage } from '../photos/photo-storage.service';

@Injectable()
export class PeopleService {
  private readonly logger = new Logger(PeopleService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: PhotoStorage,
  ) {}

  /** Names, pictures and ratings of several people, in two queries. */
  async summaries(userIds: string[]): Promise<Map<string, PersonSummary>> {
    const [users, ratings] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true, photoPath: true },
      }),
      this.prisma.review.groupBy({
        by: ['revieweeId'],
        where: { revieweeId: { in: userIds } },
        _avg: { rating: true },
        _count: true,
      }),
    ]);
    const ratingOf = new Map(ratings.map((rating) => [rating.revieweeId, rating]));
    const people = new Map<string, PersonSummary>();
    for (const { id, name, photoPath } of users) {
      people.set(id, {
        id,
        name,
        photoUrl: await this.photoUrl(photoPath),
        averageRating: ratingOf.get(id)?._avg.rating ?? null,
        reviewCount: ratingOf.get(id)?._count ?? 0,
      });
    }
    return people;
  }

  /** Null when there is no picture, or storage is down: the default picture is fine then. */
  async photoUrl(photoPath: string | null | undefined): Promise<string | null> {
    if (!photoPath) {
      return null;
    }
    try {
      return await this.storage.viewUrl(photoPath);
    } catch (error) {
      this.logger.error('Could not make a link to a profile picture', error);
      return null;
    }
  }
}
