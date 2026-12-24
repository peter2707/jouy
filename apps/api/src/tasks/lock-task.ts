import { NotFoundException } from '@nestjs/common';
import type { TaskStatus } from '@jouy/shared';
import type { Prisma } from '../generated/prisma/client';

/**
 * Reads a task and makes other changes to it wait until this transaction ends, so two requests
 * can't both act on the same status.
 */
export async function lockTask(tx: Prisma.TransactionClient, taskId: string) {
  const [task] = await tx.$queryRaw<{ posterId: string; status: TaskStatus }[]>`
    SELECT poster_id AS "posterId", status::text FROM tasks WHERE id = ${taskId}::uuid FOR UPDATE`;
  if (!task) {
    throw new NotFoundException('Task not found');
  }
  return task;
}
