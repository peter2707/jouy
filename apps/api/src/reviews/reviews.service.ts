import { ConflictException, Injectable } from '@nestjs/common';
import type { CreateReviewInput } from '@jouy/shared';
import { RegisteredUsers } from '../auth/registered-users.service';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { requireParticipant } from '../tasks/task-participants';

const REVIEW = {
  id: true,
  rating: true,
  comment: true,
  createdAt: true,
  reviewerId: true,
  reviewer: { select: { name: true } },
} as const;

@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: RegisteredUsers,
  ) {}

  /** The reviews of one task, for the two people in it. */
  async list(authSubject: string, taskId: string) {
    const userId = await this.users.requireId(authSubject);
    await requireParticipant(this.prisma, userId, taskId);
    const reviews = await this.prisma.review.findMany({
      where: { taskId },
      select: REVIEW,
      orderBy: { createdAt: 'asc' },
    });
    return reviews.map((review) => toView(review, userId));
  }

  /** Reviews the other person. Who that is comes from the task, never from the request. */
  async create(authSubject: string, taskId: string, input: CreateReviewInput) {
    const userId = await this.users.requireId(authSubject);
    const { status, otherPersonId } = await requireParticipant(this.prisma, userId, taskId);
    // Completed is a final status, so this can't change before the review is saved.
    if (status !== 'completed') {
      throw new ConflictException('You can review each other once the task is done');
    }
    try {
      const review = await this.prisma.review.create({
        data: { ...input, taskId, reviewerId: userId, revieweeId: otherPersonId },
        select: REVIEW,
      });
      return toView(review, userId);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('You have already reviewed this task');
      }
      throw error;
    }
  }
}

function toView<T extends { reviewerId: string }>({ reviewerId, ...review }: T, userId: string) {
  return { ...review, mine: reviewerId === userId };
}
