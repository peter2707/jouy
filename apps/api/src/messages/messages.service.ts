import { ForbiddenException, Injectable } from '@nestjs/common';
import type { CreateMessageInput } from '@jouy/shared';
import { RegisteredUsers } from '../auth/registered-users.service';
import { PrismaService } from '../database/prisma.service';
import { BlocksService } from '../safety/blocks.service';
import { requireParticipant } from '../tasks/task-participants';

const MAX_MESSAGES = 200;

const MESSAGE = {
  id: true,
  body: true,
  createdAt: true,
  senderId: true,
  sender: { select: { name: true } },
} as const;

@Injectable()
export class MessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: RegisteredUsers,
    private readonly blocks: BlocksService,
  ) {}

  /** The latest messages, oldest first. */
  async list(authSubject: string, taskId: string) {
    const userId = await this.users.requireId(authSubject);
    await requireParticipant(this.prisma, userId, taskId);
    const messages = await this.prisma.message.findMany({
      where: { taskId },
      select: MESSAGE,
      orderBy: { createdAt: 'desc' },
      take: MAX_MESSAGES,
    });
    return messages.reverse().map((message) => toView(message, userId));
  }

  async create(authSubject: string, taskId: string, { body }: CreateMessageInput) {
    const userId = await this.users.requireId(authSubject);
    const { otherPersonId } = await requireParticipant(this.prisma, userId, taskId);
    if (await this.blocks.between(userId, otherPersonId)) {
      throw new ForbiddenException("You can't send messages to this person");
    }
    const message = await this.prisma.message.create({
      data: { taskId, senderId: userId, body },
      select: MESSAGE,
    });
    return toView(message, userId);
  }
}

// Says whether a message is yours without giving out anyone's id.
function toView<T extends { senderId: string }>({ senderId, ...message }: T, userId: string) {
  return { ...message, mine: senderId === userId };
}
