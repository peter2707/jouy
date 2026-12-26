import { ForbiddenException, Injectable } from '@nestjs/common';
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
}
