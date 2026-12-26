import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MAX_PHOTOS, MAX_SMALL_PHOTO_BYTES, type Photo, type TaskPhotoUpload } from '@jouy/shared';
import { RegisteredUsers } from '../auth/registered-users.service';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { lockTask } from '../tasks/lock-task';
import { PhotoStorage } from './photo-storage.service';

@Injectable()
export class PhotosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: RegisteredUsers,
    private readonly storage: PhotoStorage,
  ) {}

  async list(taskId: string): Promise<Photo[]> {
    const photos = await this.prisma.taskPhoto.findMany({
      where: { taskId },
      orderBy: { createdAt: 'asc' },
    });
    return Promise.all(photos.map((photo) => this.toView(photo)));
  }

  /** The photos of several tasks, in one query. */
  async listFor(taskIds: string[]): Promise<Map<string, Photo[]>> {
    const photos = await this.prisma.taskPhoto.findMany({
      where: { taskId: { in: taskIds } },
      orderBy: { createdAt: 'asc' },
    });
    const byTask = new Map<string, Photo[]>(taskIds.map((id) => [id, []]));
    for (const photo of photos) {
      byTask.get(photo.taskId)?.push(await this.toView(photo));
    }
    return byTask;
  }

  /** Step 1: links for the browser to upload one photo and its small copy straight to storage. */
  async startUpload(authSubject: string, taskId: string): Promise<TaskPhotoUpload> {
    const userId = await this.users.requireId(authSubject);
    await this.prisma.$transaction((tx) => this.requireRoom(tx, userId, taskId));
    const photoId = randomUUID();
    const path = blobPath(taskId, photoId);
    return {
      photoId,
      uploadUrl: await this.storage.uploadUrl(path),
      smallUploadUrl: await this.storage.uploadUrl(smallPath(path)),
    };
  }

  /** Step 2: checks what was really uploaded, then adds it to the task. */
  async add(authSubject: string, taskId: string, photoId: string): Promise<Photo> {
    const userId = await this.users.requireId(authSubject);
    const path = blobPath(taskId, photoId);
    // Before touching storage, so nobody can probe or delete files on someone else's task.
    await this.prisma.$transaction((tx) => this.requireRoom(tx, userId, taskId));

    await this.storage.requireJpeg(path);
    // Without a good small copy the full photo is shown instead, so this never refuses the photo.
    const hasSmall = await this.storage.isJpeg(smallPath(path), MAX_SMALL_PHOTO_BYTES);

    try {
      const photo = await this.prisma.$transaction(async (tx) => {
        await this.requireRoom(tx, userId, taskId);
        return tx.taskPhoto.create({ data: { id: photoId, taskId, blobPath: path, hasSmall } });
      });
      return await this.toView(photo);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('This photo was already added');
      }
      throw error;
    }
  }

  async remove(authSubject: string, taskId: string, photoId: string): Promise<void> {
    const userId = await this.users.requireId(authSubject);
    await this.prisma.$transaction(async (tx) => {
      await this.requireOwnOpenTask(tx, userId, taskId);
      const removed = await tx.taskPhoto.deleteMany({ where: { id: photoId, taskId } });
      if (removed.count === 0) {
        throw new NotFoundException('Photo not found');
      }
    });
    await this.storage.deleteAll(filesOf(blobPath(taskId, photoId)));
  }

  private async toView(photo: { id: string; blobPath: string; hasSmall: boolean }): Promise<Photo> {
    const url = await this.storage.viewUrl(photo.blobPath);
    const smallUrl = photo.hasSmall ? await this.storage.viewUrl(smallPath(photo.blobPath)) : url;
    return { id: photo.id, url, smallUrl };
  }

  private async requireRoom(tx: Prisma.TransactionClient, userId: string, taskId: string) {
    await this.requireOwnOpenTask(tx, userId, taskId);
    if ((await tx.taskPhoto.count({ where: { taskId } })) >= MAX_PHOTOS) {
      throw new ConflictException(`A task can have up to ${MAX_PHOTOS} photos`);
    }
  }

  private async requireOwnOpenTask(tx: Prisma.TransactionClient, userId: string, taskId: string) {
    const task = await lockTask(tx, taskId);
    if (task.posterId !== userId) {
      throw new ForbiddenException('Only the person who posted this task can change its photos');
    }
    if (task.status !== 'open') {
      throw new ConflictException('Photos can only change while the task is open');
    }
  }
}

// Built from the task's id, so an upload for one task can't be added to another.
const blobPath = (taskId: string, photoId: string) => `${taskId}/${photoId}.jpg`;

const smallPath = (path: string) => path.replace(/\.jpg$/, '-small.jpg');

/** Every file of one photo. Deleting a small copy that never existed does nothing. */
export const filesOf = (path: string) => [path, smallPath(path)];
