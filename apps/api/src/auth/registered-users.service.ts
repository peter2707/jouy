import { ForbiddenException, Injectable } from '@nestjs/common';
import type { UserRole } from '@jouy/shared';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class RegisteredUsers {
  constructor(private readonly prisma: PrismaService) {}

  /** Our id for the signed-in person. 403 if they haven't registered yet. */
  async requireId(authSubject: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { authSubject },
      select: { id: true },
    });
    if (!user) {
      throw new ForbiddenException('Finish setting up your account first');
    }
    return user.id;
  }

  /** For doing tasks: 403 with the given reason for someone who chose only to post them. */
  requireWorkerId(authSubject: string, reason: string): Promise<string> {
    return this.requireIdUnless('poster', authSubject, reason);
  }

  /** For posting tasks: 403 with the given reason for someone who chose only to do them. */
  requirePosterId(authSubject: string, reason: string): Promise<string> {
    return this.requireIdUnless('worker', authSubject, reason);
  }

  private async requireIdUnless(
    excluded: UserRole,
    authSubject: string,
    reason: string,
  ): Promise<string> {
    const id = await this.requireId(authSubject);
    const { role } = await this.prisma.user.findUniqueOrThrow({
      where: { id },
      select: { role: true },
    });
    if (role === excluded) {
      throw new ForbiddenException(reason);
    }
    return id;
  }
}
