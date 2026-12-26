import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../database/prisma.service';

/**
 * A task's status, for its poster and its accepted worker only. Everyone else gets a 403, and so
 * does the poster until an offer is accepted.
 */
export async function requireParticipant(prisma: PrismaService, userId: string, taskId: string) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      status: true,
      posterId: true,
      offers: { where: { status: 'accepted' }, select: { workerId: true } },
    },
  });
  if (!task) {
    throw new NotFoundException('Task not found');
  }
  const workerId = task.offers[0]?.workerId;
  if (!workerId || (userId !== task.posterId && userId !== workerId)) {
    throw new ForbiddenException('Only the poster and the accepted worker can do that');
  }
  return {
    status: task.status,
    otherPersonId: userId === workerId ? task.posterId : workerId,
  };
}
