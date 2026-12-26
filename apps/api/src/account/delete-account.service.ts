import { Injectable } from '@nestjs/common';
import { DELETED_NAME } from '@jouy/shared';
import { RegisteredUsers } from '../auth/registered-users.service';
import { PrismaService } from '../database/prisma.service';
import { PhotoStorage } from '../photos/photo-storage.service';
import { filesOf } from '../photos/photos.service';

/**
 * Erases a person, but not other people's history. What belongs only to them is deleted. What they
 * share with someone else, such as a finished job, stays without their name, address or words. Their
 * sign-in account is separate, and the website sends them to delete that too.
 */
@Injectable()
export class DeleteAccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: RegisteredUsers,
    private readonly storage: PhotoStorage,
  ) {}

  async delete(authSubject: string): Promise<void> {
    const id = await this.users.requireId(authSubject);
    const files = await this.prisma.$transaction(async (tx) => {
      // Locks the tasks first, in a fixed order, so no offer is accepted halfway through.
      await tx.$queryRaw`
        SELECT t.id FROM tasks t
        WHERE t.poster_id = ${id}::uuid
           OR t.id IN (SELECT o.task_id FROM offers o WHERE o.worker_id = ${id}::uuid)
        ORDER BY t.id FOR UPDATE`;
      const { photoPath } = await tx.user.findUniqueOrThrow({ where: { id } });
      const photos = await tx.taskPhoto.findMany({ where: { task: { posterId: id } } });
      await tx.taskPhoto.deleteMany({ where: { task: { posterId: id } } });

      // Their tasks: gone, unless a worker was accepted.
      const unshared = { posterId: id, offers: { none: { status: 'accepted' as const } } };
      await tx.offer.deleteMany({ where: { task: unshared } });
      await tx.task.deleteMany({ where: unshared });
      await tx.$executeRaw`
        UPDATE tasks
        SET status = CASE WHEN status = 'assigned' THEN 'cancelled' ELSE status END,
            description = '', address = NULL,
            location = ST_SnapToGrid(location::geometry, 0.1)::geography -- about 10 km
        WHERE poster_id = ${id}::uuid`;

      // Jobs they were in the middle of: open again, without a chat the next worker could read.
      const current = await tx.task.findMany({
        where: { status: 'assigned', offers: { some: { workerId: id, status: 'accepted' } } },
        select: { id: true },
      });
      const currentIds = current.map((task) => task.id);
      await tx.message.deleteMany({ where: { taskId: { in: currentIds } } });
      await tx.taskSeen.deleteMany({ where: { taskId: { in: currentIds } } });
      await tx.taskEmail.deleteMany({ where: { taskId: { in: currentIds } } });
      await tx.task.updateMany({ where: { id: { in: currentIds } }, data: { status: 'open' } });
      await tx.offer.deleteMany({
        where: {
          workerId: id,
          OR: [{ status: { not: 'accepted' } }, { taskId: { in: currentIds } }],
        },
      });

      // Their words in finished jobs. Stars they gave still count for the other person.
      await tx.offer.updateMany({ where: { workerId: id }, data: { message: '' } });
      await tx.message.updateMany({ where: { senderId: id }, data: { body: '' } });
      await tx.review.updateMany({ where: { reviewerId: id }, data: { comment: '' } });
      await tx.review.deleteMany({ where: { revieweeId: id } });

      await tx.workerProfile.deleteMany({ where: { userId: id } });
      await tx.taskSeen.deleteMany({ where: { userId: id } });
      await tx.taskEmail.deleteMany({ where: { userId: id } });
      await tx.block.deleteMany({ where: { OR: [{ blockerId: id }, { blockedId: id }] } });
      // Reports stay, so deleting an account can't hide a scam.
      await tx.user.update({
        where: { id },
        data: {
          name: DELETED_NAME,
          email: `${id}@deleted.invalid`,
          authSubject: `deleted:${id}`,
          photoPath: null,
          emailUpdates: false,
        },
      });
      return [
        ...photos.flatMap((photo) => filesOf(photo.blobPath)),
        ...(photoPath ? [photoPath] : []),
      ];
    });
    await this.storage.deleteAll(files);
  }
}
