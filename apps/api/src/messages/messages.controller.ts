import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { createMessageSchema, type CreateMessageInput } from '@jouy/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { TokenUser } from '../auth/token-verifier.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { MessagesService } from './messages.service';
import { MINUTE, LimitPerUser } from '../limits/user-limit.guard';

@Controller('tasks/:id/messages')
@UseGuards(AuthGuard)
export class MessagesController {
  constructor(private readonly messages: MessagesService) {}

  @Get()
  list(@CurrentUser() user: TokenUser, @Param('id', ParseUUIDPipe) taskId: string) {
    return this.messages.list(user.subject, taskId);
  }

  @Post()
  @LimitPerUser(30, MINUTE)
  create(
    @CurrentUser() user: TokenUser,
    @Param('id', ParseUUIDPipe) taskId: string,
    @Body(new ZodValidationPipe(createMessageSchema)) body: CreateMessageInput,
  ) {
    return this.messages.create(user.subject, taskId, body);
  }
}
