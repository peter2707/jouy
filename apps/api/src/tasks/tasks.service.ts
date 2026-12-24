import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { CreateTaskInput, NearbyTask, NearbyTasksQuery, TaskDetail } from '@jouy/shared';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';

const MAX_RESULTS = 50;

// Raw SQL, because Prisma can't read or write PostGIS columns. Values inside $queryRaw are sent
// to PostgreSQL separately from the SQL text, so they can't change the query.
const SUMMARY = Prisma.sql`
  t.id, t.title, t.budget_amount AS "budgetAmount", t.currency::text, t.status::text,
  to_char(t.due_date, 'YYYY-MM-DD') AS "dueDate", t.created_at AS "createdAt",
  json_build_object('slug', c.slug, 'nameEn', c.name_en, 'nameKm', c.name_km) AS category`;

type Row<T extends { createdAt: string }> = Omit<T, 'createdAt'> & { createdAt: Date };

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async create(authSubject: string, input: CreateTaskInput): Promise<TaskDetail> {
    const poster = await this.prisma.user.findUnique({
      where: { authSubject },
      select: { id: true },
    });
    if (!poster) {
      throw new ForbiddenException('Finish setting up your account first');
    }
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
                         location, address_text, due_date, status)
      VALUES (${poster.id}::uuid, ${category.id}::uuid, ${input.title}, ${input.description},
              ${input.budgetAmount}, ${input.currency}::currency,
              ST_SetSRID(ST_MakePoint(${input.longitude}, ${input.latitude}), 4326)::geography,
              ${input.addressText}, ${input.dueDate ?? null}::date, 'open')
      RETURNING id`;
    return this.get(task.id);
  }

  async get(id: string): Promise<TaskDetail> {
    const [task] = await this.prisma.$queryRaw<Row<TaskDetail>[]>`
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
    return { ...task, createdAt: task.createdAt.toISOString() };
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
