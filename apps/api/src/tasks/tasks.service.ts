import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CreateTaskInput,
  MyJob,
  MyTask,
  NearbyTask,
  NearbyTasksQuery,
  TaskDetail,
  TaskPlace,
  TaskStatus,
} from '@jouy/shared';
import { RegisteredUsers } from '../auth/registered-users.service';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { PeopleService } from '../people/people.service';
import { PhotoStorage } from '../photos/photo-storage.service';
import { filesOf, PhotosService } from '../photos/photos.service';
import { lockTask } from './lock-task';
import { justAccepted, unreadMessages } from './unseen';

const MAX_RESULTS = 50;
const MAX_OWN = 100;
const POSTERS_ONLY = 'Only people who need help can post tasks';

// Raw SQL, because Prisma can't read or write PostGIS columns. Values inside $queryRaw are sent
// to PostgreSQL separately from the SQL text, so they can't change the query.
const SUMMARY = Prisma.sql`
  t.id, t.title, t.budget_amount AS "budgetAmount", t.currency::text, t.status::text,
  to_char(t.due_date, 'YYYY-MM-DD') AS "dueDate", t.created_at AS "createdAt",
  json_build_object('slug', c.slug, 'nameEn', c.name_en, 'nameKm', c.name_km,
    'nameZh', c.name_zh) AS category`;

type Row<T extends { createdAt: string }> = Omit<T, 'createdAt'> & { createdAt: Date };

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: RegisteredUsers,
    private readonly photos: PhotosService,
    private readonly storage: PhotoStorage,
    private readonly people: PeopleService,
  ) {}

  async create(authSubject: string, input: CreateTaskInput): Promise<TaskDetail> {
    const posterId = await this.users.requirePosterId(authSubject, POSTERS_ONLY);
    await this.requireCategory(input.categoryId);

    // PostGIS takes longitude first.
    const [task] = await this.prisma.$queryRaw<{ id: string }[]>`
      INSERT INTO tasks (poster_id, category_id, title, description, budget_amount, currency,
                         location, address_text, address, due_date, status)
      VALUES (${posterId}::uuid, ${input.categoryId}::uuid, ${input.title}, ${input.description},
              ${input.budgetAmount}, ${input.currency}::currency,
              ST_SetSRID(ST_MakePoint(${input.longitude}, ${input.latitude}), 4326)::geography,
              ${input.addressText}, ${input.address}, ${input.dueDate ?? null}::date, 'open')
      RETURNING id`;
    return this.get(task.id);
  }

  async get(id: string): Promise<TaskDetail> {
    const [task] = await this.prisma.$queryRaw<Omit<Row<TaskDetail>, 'photos'>[]>`
      SELECT ${SUMMARY}, t.description, t.address_text AS "addressText",
             json_build_object(
               'latitude', round(ST_Y(t.location::geometry)::numeric, 2),
               'longitude', round(ST_X(t.location::geometry)::numeric, 2)
             ) AS "approximateLocation",
             json_build_object('name', u.name) AS poster
      FROM tasks t
      JOIN categories c ON c.id = t.category_id
      JOIN users u ON u.id = t.poster_id
      WHERE t.id = ${id}::uuid`;
    if (!task) {
      throw new NotFoundException('Task not found');
    }
    const photos = await this.photos.list(id);
    return { ...task, createdAt: task.createdAt.toISOString(), photos };
  }

  /** The signed-in person's own tasks, newest first. */
  async listOwn(authSubject: string): Promise<MyTask[]> {
    const userId = await this.users.requirePosterId(authSubject, POSTERS_ONLY);
    const tasks = await this.prisma.$queryRaw<Omit<Row<MyTask>, 'photos'>[]>`
      SELECT ${SUMMARY},
             (SELECT count(*)::int FROM offers o
              WHERE o.task_id = t.id AND o.status = 'pending') AS "pendingOffers",
             ${unreadMessages(userId)} AS "unreadMessages",
             NOT EXISTS (SELECT 1 FROM offers o
                         WHERE o.task_id = t.id AND o.status = 'accepted') AS "canDelete"
      FROM tasks t
      JOIN categories c ON c.id = t.category_id
      WHERE t.poster_id = ${userId}::uuid
      ORDER BY t.created_at DESC
      LIMIT ${MAX_OWN}`;
    return this.withPhotos(tasks);
  }

  /**
   * Tasks the signed-in person has made an offer on: the ones they are doing now first. Open to
   * everyone, so changing how you use Jouy never cuts you off from a job you were accepted for.
   */
  async listJobs(authSubject: string): Promise<MyJob[]> {
    const userId = await this.users.requireId(authSubject);
    const jobs = await this.prisma.$queryRaw<
      (Omit<Row<MyJob>, 'photos' | 'poster'> & { posterId: string })[]
    >`
      SELECT ${SUMMARY}, t.poster_id AS "posterId",
             json_build_object('amount', o.amount, 'currency', o.currency, 'status', o.status)
               AS offer,
             ${justAccepted(userId)} AS "justAccepted",
             CASE WHEN o.status = 'accepted' THEN ${unreadMessages(userId)} ELSE 0 END
               AS "unreadMessages"
      FROM offers o
      JOIN tasks t ON t.id = o.task_id
      JOIN categories c ON c.id = t.category_id
      WHERE o.worker_id = ${userId}::uuid
      ORDER BY (o.status = 'accepted' AND t.status = 'assigned') DESC, o.created_at DESC
      LIMIT ${MAX_OWN}`;
    const people = await this.people.summaries(jobs.map((job) => job.posterId));
    return (await this.withPhotos(jobs)).map(({ posterId, ...job }) => ({
      ...job,
      poster: people.get(posterId)!,
    }));
  }

  /** Changes an open task. Workers who already made an offer are told, see OffersService.viewer. */
  async update(authSubject: string, id: string, input: CreateTaskInput): Promise<TaskDetail> {
    const userId = await this.users.requireId(authSubject);
    await this.requireCategory(input.categoryId);
    await this.prisma.$transaction(async (tx) => {
      const task = await this.lockOwn(tx, userId, id);
      if (task.status !== 'open') {
        throw new ConflictException('Only an open task can be changed');
      }
      await tx.$executeRaw`
        UPDATE tasks
        SET category_id = ${input.categoryId}::uuid, title = ${input.title},
            description = ${input.description}, budget_amount = ${input.budgetAmount},
            currency = ${input.currency}::currency,
            location = ST_SetSRID(ST_MakePoint(${input.longitude}, ${input.latitude}), 4326)::geography,
            address_text = ${input.addressText}, address = ${input.address},
            due_date = ${input.dueDate ?? null}::date, updated_at = clock_timestamp()
        WHERE id = ${id}::uuid`;
    });
    return this.get(id);
  }

  /**
   * Deletes a task for good, with its photos and offers. Not once an offer has been accepted,
   * because the messages and reviews are also the worker's.
   */
  async remove(authSubject: string, id: string): Promise<void> {
    const userId = await this.users.requireId(authSubject);
    const files = await this.prisma.$transaction(async (tx) => {
      await this.lockOwn(tx, userId, id);
      if ((await tx.offer.count({ where: { taskId: id, status: 'accepted' } })) > 0) {
        throw new ConflictException('A task with an accepted offer can only be cancelled');
      }
      const photos = await tx.taskPhoto.findMany({ where: { taskId: id } });
      await tx.taskPhoto.deleteMany({ where: { taskId: id } });
      await tx.offer.deleteMany({ where: { taskId: id } });
      await tx.task.delete({ where: { id } });
      return photos.flatMap((photo) => filesOf(photo.blobPath));
    });
    // Only after the task is really gone, so a failure above can't leave it without its photos.
    await this.storage.deleteAll(files);
  }

  /**
   * The exact place. It may be someone's home, so a worker sees it only while the task is theirs:
   * after their offer is accepted, and until the task is completed or cancelled.
   */
  async getPlace(authSubject: string, id: string): Promise<TaskPlace> {
    const userId = await this.users.requireId(authSubject);
    const [task] = await this.prisma.$queryRaw<(TaskPlace & { allowed: boolean })[]>`
      SELECT t.address, ST_Y(t.location::geometry) AS latitude,
             ST_X(t.location::geometry) AS longitude,
             t.poster_id = ${userId}::uuid OR (t.status = 'assigned' AND EXISTS (
               SELECT 1 FROM offers o
               WHERE o.task_id = t.id AND o.worker_id = ${userId}::uuid AND o.status = 'accepted'
             )) AS allowed
      FROM tasks t
      WHERE t.id = ${id}::uuid`;
    if (!task) {
      throw new NotFoundException('Task not found');
    }
    const { allowed, ...place } = task;
    if (!allowed) {
      throw new ForbiddenException('Only the poster and the accepted worker can see the address');
    }
    return place;
  }

  /** The poster says the work is done. */
  complete(authSubject: string, id: string): Promise<void> {
    return this.close(authSubject, id, 'completed', ['assigned']);
  }

  cancel(authSubject: string, id: string): Promise<void> {
    return this.close(authSubject, id, 'cancelled', ['open', 'assigned']);
  }

  private async close(
    authSubject: string,
    id: string,
    status: 'completed' | 'cancelled',
    allowedFrom: TaskStatus[],
  ): Promise<void> {
    const userId = await this.users.requireId(authSubject);
    await this.prisma.$transaction(async (tx) => {
      const task = await this.lockOwn(tx, userId, id);
      if (!allowedFrom.includes(task.status)) {
        throw new ConflictException(`This task is ${task.status}, so it can't be ${status}`);
      }
      await tx.task.update({ where: { id }, data: { status } });
      // Nobody should be left waiting on a cancelled task.
      await tx.offer.updateMany({
        where: { taskId: id, status: 'pending' },
        data: { status: 'declined' },
      });
    });
  }

  /** Open tasks within the radius, newest first. */
  async findNearby({ lat, lng, radiusKm, category, q }: NearbyTasksQuery): Promise<NearbyTask[]> {
    const here = Prisma.sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography`;
    const inCategory = category ? Prisma.sql`AND c.slug = ${category}` : Prisma.empty;
    const tasks = await this.prisma.$queryRaw<Omit<Row<NearbyTask>, 'photos'>[]>`
      SELECT ${SUMMARY}, round(ST_Distance(t.location, ${here}) / 1000)::int AS "distanceKm"
      FROM tasks t
      JOIN categories c ON c.id = t.category_id
      WHERE t.status = 'open'
        AND ST_DWithin(t.location, ${here}, ${radiusKm * 1000})
        ${inCategory}
        ${withWords(q)}
      ORDER BY t.created_at DESC
      LIMIT ${MAX_RESULTS}`;
    return this.withPhotos(tasks);
  }

  private async withPhotos<T extends { id: string; createdAt: Date }>(tasks: T[]) {
    const photos = await this.photos.listFor(tasks.map((task) => task.id));
    return tasks.map((task) => ({
      ...task,
      createdAt: task.createdAt.toISOString(),
      photos: photos.get(task.id) ?? [],
    }));
  }

  private async lockOwn(tx: Prisma.TransactionClient, userId: string, id: string) {
    const task = await lockTask(tx, id);
    if (task.posterId !== userId) {
      throw new ForbiddenException('Only the person who posted this task can do that');
    }
    return task;
  }

  private async requireCategory(id: string) {
    if ((await this.prisma.category.count({ where: { id } })) === 0) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'Validation failed',
        errors: [{ field: 'categoryId', message: 'Choose a category' }],
      });
    }
  }
}

/**
 * Every word must appear somewhere in the title, description or area. Looks inside words, because
 * Khmer and Chinese don't put spaces between them.
 */
function withWords(q = '') {
  const words = q.split(/\s+/).filter(Boolean);
  const conditions = words.map((word) => {
    const pattern = `%${word.replace(/[\\%_]/g, '\\$&')}%`; // these mean something else to LIKE
    return Prisma.sql`AND (t.title ILIKE ${pattern} OR t.description ILIKE ${pattern}
                       OR t.address_text ILIKE ${pattern})`;
  });
  return conditions.length > 0 ? Prisma.join(conditions, ' ') : Prisma.empty;
}
