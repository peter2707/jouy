import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { SeenInput, Updates } from '@jouy/shared';
import { RegisteredUsers } from '../auth/registered-users.service';
import { PrismaService } from '../database/prisma.service';
import { justAccepted, newOffers, unreadMessages } from './unseen';

@Injectable()
export class UpdatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: RegisteredUsers,
  ) {}

  async count(authSubject: string): Promise<Updates> {
    const userId = await this.users.requireId(authSubject);
    const [updates] = await this.prisma.$queryRaw<Updates[]>`
      SELECT
        (SELECT count(*)::int FROM tasks t
         WHERE t.poster_id = ${userId}::uuid
           AND (${newOffers(userId)} > 0 OR ${unreadMessages(userId)} > 0)) AS tasks,
        (SELECT count(*)::int FROM offers o JOIN tasks t ON t.id = o.task_id
         WHERE o.worker_id = ${userId}::uuid AND o.status = 'accepted'
           AND (${justAccepted(userId)} OR ${unreadMessages(userId)} > 0)) AS jobs`;
    return updates;
  }

  /** Remembers how far someone has read. It never goes back, and never into the future. */
  async markSeen(authSubject: string, taskId: string, { at }: SeenInput): Promise<void> {
    const userId = await this.users.requireId(authSubject);
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      select: {
        posterId: true,
        offers: { where: { workerId: userId, status: 'accepted' }, select: { id: true } },
      },
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }
    if (task.posterId !== userId && task.offers.length === 0) {
      throw new ForbiddenException('Only the poster and the accepted worker can do that');
    }
    await this.prisma.$executeRaw`
      INSERT INTO task_seen (task_id, user_id, seen_at)
      VALUES (${taskId}::uuid, ${userId}::uuid,
              least(clock_timestamp(), coalesce(${at}::timestamptz, 'epoch')))
      ON CONFLICT (task_id, user_id) DO UPDATE
      SET seen_at = greatest(task_seen.seen_at, EXCLUDED.seen_at)`;
  }
}
