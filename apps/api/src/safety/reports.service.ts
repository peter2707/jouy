import { Injectable, NotFoundException } from '@nestjs/common';
import type { CreateReportInput, Report } from '@jouy/shared';
import { RegisteredUsers } from '../auth/registered-users.service';
import { PrismaService } from '../database/prisma.service';

const MAX_REPORTS = 200;

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: RegisteredUsers,
  ) {}

  /** The person reported is never told. */
  async create(authSubject: string, input: CreateReportInput): Promise<void> {
    const reporterId = await this.users.requireId(authSubject);
    const about = await this.describe(input);
    if (about === undefined) {
      throw new NotFoundException('Nothing to report here');
    }
    await this.prisma.report.create({ data: { ...input, reporterId, about } });
  }

  /** Unhandled ones first, oldest first. For admins only, see AdminGuard. */
  async list(): Promise<Report[]> {
    const reports = await this.prisma.report.findMany({
      omit: { reporterId: true },
      include: { reporter: { select: { name: true } } },
      orderBy: [{ handledAt: { sort: 'desc', nulls: 'first' } }, { createdAt: 'asc' }],
      take: MAX_REPORTS,
    });
    return reports.map(({ reporter, createdAt, handledAt, ...report }) => ({
      ...report,
      reporterName: reporter.name,
      createdAt: createdAt.toISOString(),
      handledAt: handledAt?.toISOString() ?? null,
    }));
  }

  async markHandled(id: string): Promise<void> {
    const { count } = await this.prisma.report.updateMany({
      where: { id },
      data: { handledAt: new Date() },
    });
    if (count === 0) {
      throw new NotFoundException('Report not found');
    }
  }

  private async describe({ taskId, personId }: CreateReportInput): Promise<string | undefined> {
    if (taskId) {
      return (await this.prisma.task.findUnique({ where: { id: taskId } }))?.title;
    }
    return (await this.prisma.user.findUnique({ where: { id: personId } }))?.name;
  }
}
