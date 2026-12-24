import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  createTaskSchema,
  nearbyTasksSchema,
  type CreateTaskInput,
  type NearbyTasksQuery,
} from '@jouy/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { TokenUser } from '../auth/token-verifier.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { TasksService } from './tasks.service';

/**
 * Tasks. Browsing is public; posting needs a registered account.
 *
 * Later: PATCH /tasks/:id, POST /tasks/:id/cancel, POST /tasks/:id/complete,
 * POST /tasks/:id/photos/upload-url (short-lived Blob Storage link).
 */
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Post()
  @UseGuards(AuthGuard)
  create(
    @CurrentUser() user: TokenUser,
    @Body(new ZodValidationPipe(createTaskSchema)) body: CreateTaskInput,
  ) {
    return this.tasks.create(user.subject, body);
  }

  @Get()
  list(@Query(new ZodValidationPipe(nearbyTasksSchema)) query: NearbyTasksQuery) {
    return this.tasks.findNearby(query);
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.tasks.get(id);
  }
}
