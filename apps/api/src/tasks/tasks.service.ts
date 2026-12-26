import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CreateTaskInput,
  NearbyTask,
  NearbyTasksQuery,
  TaskDetail,
  TaskPlace,
  TaskStatus,
} from '@jouy/shared';
import { RegisteredUsers } from '../auth/registered-users.service';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { PhotosService } from '../photos/photos.service';
import { lockTask } from './lock-task';

const MAX_RESULTS = 50;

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
  ) {}

  async create(authSubject: string, input: CreateTaskInput): Promise<TaskDetail> {
    const posterId = await this.users.requireId(authSubject);
    const category = await this.prisma.category.findUnique({ where: { id: input.categoryId } });
    if (!category) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'Validation failed',
        errors: [{ field: 'categoryId', message: 'Choose a category' }],
      });
    }

    // PostGIS takes longitude first.
    const [task] = await this.prisma.$queryRaw<{ id: string }[]>`
      INSERT INTO tasks (poster_id, category_id, title, description, budget_amount, currency,
                         location, address_text, address, due_date, status)
      VALUES (${posterId}::uuid, ${category.id}::uuid, ${input.title}, ${input.description},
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
      const task = await lockTask(tx, id);
      if (task.posterId !== userId) {
        throw new ForbiddenException('Only the person who posted this task can do that');
      }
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
  async findNearby({ lat, lng, radiusKm, category }: NearbyTasksQuery): Promise<NearbyTask[]> {
    const here = Prisma.sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography`;
    const inCategory = category ? Prisma.sql`AND c.slug = ${category}` : Prisma.empty;
    const tasks = await this.prisma.$queryRaw<Row<NearbyTask>[]>`
      SELECT ${SUMMARY}, round(ST_Distance(t.location, ${here}) / 1000)::int AS "distanceKm"
      FROM tasks t
      JOIN categories c ON c.id = t.category_id
      WHERE t.status = 'open'
        AND ST_DWithin(t.location, ${here}, ${radiusKm * 1000})
        ${inCategory}
      ORDER BY t.created_at DESC
      LIMIT ${MAX_RESULTS}`;
    return tasks.map((task) => ({ ...task, createdAt: task.createdAt.toISOString() }));
  }
}
