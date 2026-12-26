import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { MAX_PHOTO_BYTES, MAX_PHOTOS, type Photo, type PhotoUpload } from '@jouy/shared';
import { RegisteredUsers } from '../auth/registered-users.service';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { lockTask } from '../tasks/lock-task';
import { PhotoStorage } from './photo-storage.service';

// Every JPEG file starts with these bytes.
const JPEG_START = Buffer.from([0xff, 0xd8, 0xff]);

@Injectable()
export class PhotosService {
  private readonly logger = new Logger(PhotosService.name);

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
    return Promise.all(
      photos.map(async ({ id, blobPath }) => ({ id, url: await this.storage.viewUrl(blobPath) })),
    );
  }

  /** The photos of several tasks, in one query. */
  async listFor(taskIds: string[]): Promise<Map<string, Photo[]>> {
    const photos = await this.prisma.taskPhoto.findMany({
      where: { taskId: { in: taskIds } },
      orderBy: { createdAt: 'asc' },
    });
    const byTask = new Map<string, Photo[]>(taskIds.map((id) => [id, []]));
    for (const { id, taskId, blobPath } of photos) {
      byTask.get(taskId)?.push({ id, url: await this.storage.viewUrl(blobPath) });
    }
    return byTask;
  }

  /** Deletes files whose rows are already gone. A file left behind can't be reached by anyone. */
  async deleteFiles(blobPaths: string[]): Promise<void> {
    const results = await Promise.allSettled(blobPaths.map((path) => this.storage.delete(path)));
    for (const result of results) {
      if (result.status === 'rejected') {
        this.logger.error('Could not delete a photo file', result.reason);
      }
    }
  }

  /** Step 1: a link for the browser to upload one photo straight to storage. */
  async startUpload(authSubject: string, taskId: string): Promise<PhotoUpload> {
    const userId = await this.users.requireId(authSubject);
    await this.prisma.$transaction((tx) => this.requireRoom(tx, userId, taskId));
    const photoId = randomUUID();
    return { photoId, uploadUrl: await this.storage.uploadUrl(blobPath(taskId, photoId)) };
  }

  /** Step 2: checks what was really uploaded, then adds it to the task. */
  async add(authSubject: string, taskId: string, photoId: string): Promise<Photo> {
    const userId = await this.users.requireId(authSubject);
    const path = blobPath(taskId, photoId);
    // Before touching storage, so nobody can probe or delete files on someone else's task.
    await this.prisma.$transaction((tx) => this.requireRoom(tx, userId, taskId));

    const file = await this.storage.inspect(path);
    if (!file) {
      throw new BadRequestException('Upload the photo first');
    }
    if (file.size > MAX_PHOTO_BYTES || !file.start.equals(JPEG_START)) {
      await this.storage.delete(path);
      throw new BadRequestException('Photos must be JPEG files of 5 MB or less');
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await this.requireRoom(tx, userId, taskId);
        await tx.taskPhoto.create({ data: { id: photoId, taskId, blobPath: path } });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('This photo was already added');
      }
      throw error;
    }
    return { id: photoId, url: await this.storage.viewUrl(path) };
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
    await this.storage.delete(blobPath(taskId, photoId));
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
