import { randomUUID } from 'node:crypto';
import { ConflictException, Injectable } from '@nestjs/common';
import type { UpdateAccountInput, PhotoUpload } from '@jouy/shared';
import { RegisteredUsers } from '../auth/registered-users.service';
import { PrismaService } from '../database/prisma.service';
import { PhotoStorage } from '../photos/photo-storage.service';

/** What people change about their own account. The person always comes from the token. */
@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: RegisteredUsers,
    private readonly storage: PhotoStorage,
  ) {}

  /**
   * Changing how they use Jouy keeps any worker profile, but hides it while the person only posts tasks. Someone who only
   * does tasks can't see their own, and the other way round, so nothing unfinished may be left.
   */
  async update(authSubject: string, input: UpdateAccountInput): Promise<void> {
    const id = await this.users.requireId(authSubject);
    const { role } = input;
    if (role === 'worker') {
      const unfinished = await this.prisma.task.count({
        where: { posterId: id, status: { in: ['open', 'assigned'] } },
      });
      if (unfinished > 0) {
        throw new ConflictException('Finish or cancel the tasks you posted first');
      }
    }
    if (role === 'poster') {
      const jobs = await this.prisma.offer.count({
        where: { workerId: id, status: 'accepted', task: { status: 'assigned' } },
      });
      if (jobs > 0) {
        throw new ConflictException('Finish the jobs you were accepted for first');
      }
    }
    await this.prisma.user.update({ where: { id }, data: input });
  }

  /** Step 1: a link for the browser to upload a picture straight to storage. */
  async startPhoto(authSubject: string): Promise<PhotoUpload> {
    const userId = await this.users.requireId(authSubject);
    const photoId = randomUUID();
    return { photoId, uploadUrl: await this.storage.uploadUrl(photoPath(userId, photoId)) };
  }

  /** Step 2: checks what was really uploaded, then uses it. */
  async setPhoto(authSubject: string, photoId: string): Promise<void> {
    const userId = await this.users.requireId(authSubject);
    const path = photoPath(userId, photoId);
    await this.storage.requireJpeg(path);
    await this.replacePhoto(userId, path);
  }

  async removePhoto(authSubject: string): Promise<void> {
    await this.replacePhoto(await this.users.requireId(authSubject), null);
  }

  private async replacePhoto(id: string, path: string | null) {
    const { photoPath: old } = await this.prisma.user.findUniqueOrThrow({
      where: { id },
      select: { photoPath: true },
    });
    await this.prisma.user.update({ where: { id }, data: { photoPath: path } });
    if (old && old !== path) {
      await this.storage.deleteAll([old]);
    }
  }
}

// Built from the person's id, so nobody can use a file that someone else uploaded.
const photoPath = (userId: string, photoId: string) => `people/${userId}/${photoId}.jpg`;
