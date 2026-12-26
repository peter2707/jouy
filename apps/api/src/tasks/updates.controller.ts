import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Put,
  UseGuards,
} from '@nestjs/common';
import { seenSchema, type SeenInput } from '@jouy/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { TokenUser } from '../auth/token-verifier.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { TasksService } from './tasks.service';
import { UpdatesService } from './updates.service';

@Controller()
@UseGuards(AuthGuard)
export class UpdatesController {
  constructor(
    private readonly tasks: TasksService,
    private readonly updates: UpdatesService,
  ) {}

  @Get('me/jobs')
  jobs(@CurrentUser() user: TokenUser) {
    return this.tasks.listJobs(user.subject);
  }

  @Get('me/updates')
  count(@CurrentUser() user: TokenUser) {
    return this.updates.count(user.subject);
  }

  @Put('tasks/:id/seen')
  @HttpCode(204)
  markSeen(
    @CurrentUser() user: TokenUser,
    @Param('id', ParseUUIDPipe) taskId: string,
    @Body(new ZodValidationPipe(seenSchema)) body: SeenInput,
  ) {
    return this.updates.markSeen(user.subject, taskId, body);
  }
}
