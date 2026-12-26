import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { CreateOfferInput } from '@jouy/shared';
import { RegisteredUsers } from '../auth/registered-users.service';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { PeopleService } from '../people/people.service';
import { BlocksService } from '../safety/blocks.service';
import { lockTask } from '../tasks/lock-task';

const OFFER = {
  id: true,
  amount: true,
  currency: true,
  message: true,
  status: true,
  createdAt: true,
} as const;

@Injectable()
export class OffersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: RegisteredUsers,
    private readonly people: PeopleService,
    private readonly blocks: BlocksService,
  ) {}

  async create(authSubject: string, taskId: string, input: CreateOfferInput) {
    const workerId = await this.users.requireWorkerId(
      authSubject,
      'Only workers can make an offer',
    );
    try {
      return await this.prisma.$transaction(async (tx) => {
        const task = await lockTask(tx, taskId);
        if (task.posterId === workerId) {
          throw new ForbiddenException("You can't make an offer on your own task");
        }
        if (task.status !== 'open') {
          throw new ConflictException('This task is no longer open');
        }
        if (await this.blocks.between(workerId, task.posterId, tx)) {
          throw new ForbiddenException("You can't make an offer on this task");
        }
        return tx.offer.create({ data: { ...input, taskId, workerId }, select: OFFER });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('You have already made an offer on this task');
      }
      throw error;
    }
  }

  /** Every offer on a task, oldest first. Only its poster may see them. */
  async listForPoster(authSubject: string, taskId: string) {
    const { isPoster } = await this.viewer(authSubject, taskId);
    if (!isPoster) {
      throw new ForbiddenException('Only the person who posted this task can see its offers');
    }
    const offers = await this.prisma.offer.findMany({
      where: { taskId },
      select: {
        ...OFFER,
        workerId: true,
        worker: { select: { role: true, workerProfile: { select: { userId: true } } } },
      },
      orderBy: { createdAt: 'asc' },
    });
    const people = await this.people.summaries(offers.map((offer) => offer.workerId));
    return offers.map(({ workerId, worker, ...offer }) => ({
      ...offer,
      worker: {
        hasProfile: worker.workerProfile !== null && worker.role !== 'poster',
        ...people.get(workerId),
      },
    }));
  }

  async viewer(authSubject: string, taskId: string) {
    const userId = await this.users.requireId(authSubject);
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      select: {
        posterId: true,
        status: true,
        updatedAt: true,
        offers: { where: { workerId: userId }, select: OFFER },
      },
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }
    const myOffer = task.offers[0] ?? null;
    return {
      isPoster: task.posterId === userId,
      poster: (await this.people.summaries([task.posterId])).get(task.posterId),
      myOffer,
      // While a task is open, only an edit moves updatedAt.
      changedSinceOffer:
        task.status === 'open' && myOffer !== null && task.updatedAt > myOffer.createdAt,
    };
  }

  /** Accepts one offer, declines the other pending ones and assigns the task, all or nothing. */
  async accept(authSubject: string, offerId: string): Promise<void> {
    const userId = await this.users.requireId(authSubject);
    const { taskId } = await this.find(offerId);
    await this.prisma.$transaction(async (tx) => {
      const task = await lockTask(tx, taskId);
      if (task.posterId !== userId) {
        throw new ForbiddenException('Only the person who posted this task can accept an offer');
      }
      if (task.status !== 'open') {
        throw new ConflictException('This task is no longer open');
      }
      // Checks the status again here, in case the worker has just withdrawn it.
      const accepted = await tx.offer.updateMany({
        where: { id: offerId, status: 'pending' },
        data: { status: 'accepted' },
      });
      if (accepted.count === 0) {
        throw new ConflictException('This offer is no longer available');
      }
      await tx.offer.updateMany({
        where: { taskId, status: 'pending' },
        data: { status: 'declined' },
      });
      await tx.task.update({ where: { id: taskId }, data: { status: 'assigned' } });
    });
  }

  async withdraw(authSubject: string, offerId: string): Promise<void> {
    const userId = await this.users.requireId(authSubject);
    const { workerId } = await this.find(offerId);
    if (workerId !== userId) {
      throw new ForbiddenException('Only the person who made this offer can withdraw it');
    }
    const withdrawn = await this.prisma.offer.updateMany({
      where: { id: offerId, status: 'pending' },
      data: { status: 'withdrawn' },
    });
    if (withdrawn.count === 0) {
      throw new ConflictException('Only a pending offer can be withdrawn');
    }
  }

  private async find(offerId: string) {
    const offer = await this.prisma.offer.findUnique({
      where: { id: offerId },
      select: { taskId: true, workerId: true },
    });
    if (!offer) {
      throw new NotFoundException('Offer not found');
    }
    return offer;
  }
}
