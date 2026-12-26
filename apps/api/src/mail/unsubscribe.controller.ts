import { Body, Controller, ForbiddenException, HttpCode, Post } from '@nestjs/common';
import { unsubscribeSchema, type UnsubscribeInput } from '@jouy/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PrismaService } from '../database/prisma.service';
import { isSigned } from './unsubscribe-link';

@Controller('unsubscribe')
export class UnsubscribeController {
  constructor(private readonly prisma: PrismaService) {}

  /** No sign-in: the signature in the email proves it was meant for them. */
  @Post()
  @HttpCode(204)
  async unsubscribe(@Body(new ZodValidationPipe(unsubscribeSchema)) body: UnsubscribeInput) {
    if (!isSigned(body.person, body.signature)) {
      throw new ForbiddenException('This link is not valid');
    }
    await this.prisma.user.updateMany({
      where: { id: body.person },
      data: { emailUpdates: false },
    });
  }
}
