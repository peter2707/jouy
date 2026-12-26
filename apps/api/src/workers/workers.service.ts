import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { PublicWorker, WorkerProfile } from '@jouy/shared';
import { RegisteredUsers } from '../auth/registered-users.service';
import { PrismaService } from '../database/prisma.service';
import { PeopleService } from '../people/people.service';

@Injectable()
export class WorkersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: RegisteredUsers,
    private readonly people: PeopleService,
  ) {}

  /** The signed-in person's own profile, with their work area. */
  async getOwn(authSubject: string): Promise<WorkerProfile> {
    const userId = await this.requireWorker(authSubject);
    const [profile] = await this.prisma.$queryRaw<WorkerProfile[]>`
      SELECT skills, bio, service_radius_km AS "serviceRadiusKm",
             ST_Y(service_location::geometry) AS latitude,
             ST_X(service_location::geometry) AS longitude
      FROM worker_profiles
      WHERE user_id = ${userId}::uuid`;
    if (!profile) {
      throw new NotFoundException('No profile yet');
    }
    return profile;
  }

  /** Creates or replaces the signed-in person's own profile. */
  async saveOwn(authSubject: string, input: WorkerProfile): Promise<WorkerProfile> {
    const userId = await this.requireWorker(authSubject);
    const known = await this.prisma.category.count({ where: { slug: { in: input.skills } } });
    if (known !== input.skills.length) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'Validation failed',
        errors: [{ field: 'skills', message: 'Choose skills from the list' }],
      });
    }

    // It is probably near their home, so keep no more than the search needs: about 1 km.
    const latitude = Number(input.latitude.toFixed(2));
    const longitude = Number(input.longitude.toFixed(2));
    // PostGIS takes longitude first.
    await this.prisma.$executeRaw`
      INSERT INTO worker_profiles (user_id, skills, bio, service_location, service_radius_km)
      VALUES (${userId}::uuid, ${input.skills}::text[], ${input.bio},
              ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography,
              ${input.serviceRadiusKm})
      ON CONFLICT (user_id) DO UPDATE
      SET skills = EXCLUDED.skills, bio = EXCLUDED.bio,
          service_location = EXCLUDED.service_location,
          service_radius_km = EXCLUDED.service_radius_km`;
    return { ...input, latitude, longitude };
  }

  /** A worker as other people see them. */
  async getPublic(authSubject: string, workerId: string): Promise<PublicWorker> {
    await this.users.requireId(authSubject);
    const profile = await this.prisma.workerProfile.findUnique({
      // Hidden while the person only posts tasks.
      where: { userId: workerId, user: { role: { not: 'poster' } } },
      select: { skills: true, bio: true, serviceRadiusKm: true },
    });
    if (!profile) {
      throw new NotFoundException('Worker not found');
    }
    const [skills, people] = await Promise.all([
      this.prisma.category.findMany({
        where: { slug: { in: profile.skills } },
        select: { slug: true, nameEn: true, nameKm: true, nameZh: true },
        orderBy: { nameEn: 'asc' },
      }),
      this.people.summaries([workerId]),
    ]);
    return { ...profile, skills, ...people.get(workerId)! };
  }

  /** Someone who only posts tasks has no worker profile to read or change. */
  private async requireWorker(authSubject: string): Promise<string> {
    const id = await this.users.requireId(authSubject);
    const { role } = await this.prisma.user.findUniqueOrThrow({
      where: { id },
      select: { role: true },
    });
    if (role === 'poster') {
      throw new ForbiddenException('Only workers have a worker profile');
    }
    return id;
  }
}
