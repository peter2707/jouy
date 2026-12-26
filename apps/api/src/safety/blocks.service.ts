import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { BlockedPerson } from '@jouy/shared';
import { RegisteredUsers } from '../auth/registered-users.service';
import { PrismaService } from '../database/prisma.service';
import type { Prisma } from '../generated/prisma/client';

@Injectable()
export class BlocksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: RegisteredUsers,
  ) {}

  /** Whether either person has blocked the other. Neither is ever told which. */
  async between(a: string, b: string, db: Prisma.TransactionClient = this.prisma) {
    const blocks = await db.block.count({
      where: {
        OR: [
          { blockerId: a, blockedId: b },
          { blockerId: b, blockedId: a },
        ],
      },
    });
    return blocks > 0;
  }

  async list(authSubject: string): Promise<BlockedPerson[]> {
    const blockerId = await this.users.requireId(authSubject);
    const blocks = await this.prisma.block.findMany({
      where: { blockerId },
      select: { blocked: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return blocks.map(({ blocked }) => blocked);
  }

  /** Also ends any offers still waiting between the two, in both directions. */
  async add(authSubject: string, blockedId: string): Promise<void> {
    const blockerId = await this.users.requireId(authSubject);
    if (blockerId === blockedId) {
      throw new BadRequestException("You can't block yourself");
    }
    if ((await this.prisma.user.count({ where: { id: blockedId } })) === 0) {
      throw new NotFoundException('Person not found');
    }
    await this.prisma.$transaction([
      this.prisma.block.upsert({
        where: { blockerId_blockedId: { blockerId, blockedId } },
        create: { blockerId, blockedId },
        update: {},
      }),
      this.prisma.offer.updateMany({
        where: { status: 'pending', workerId: blockedId, task: { posterId: blockerId } },
        data: { status: 'declined' },
      }),
      this.prisma.offer.updateMany({
        where: { status: 'pending', workerId: blockerId, task: { posterId: blockedId } },
        data: { status: 'withdrawn' },
      }),
    ]);
  }

  async remove(authSubject: string, blockedId: string): Promise<void> {
    const blockerId = await this.users.requireId(authSubject);
    await this.prisma.block.deleteMany({ where: { blockerId, blockedId } });
  }
}
