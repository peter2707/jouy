import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { ChangeRoleInput, PhotoUpload } from '@jouy/shared';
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

  /** Keeps any worker profile, but hides it while the person only posts tasks. */
  async changeRole(authSubject: string, { role }: ChangeRoleInput): Promise<void> {
    const id = await this.users.requireId(authSubject);
    await this.prisma.user.update({ where: { id }, data: { role } });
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
