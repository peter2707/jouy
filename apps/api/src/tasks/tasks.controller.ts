import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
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
import { DAY, HOUR, LimitRule, UserLimitGuard } from '../limits/user-limit.guard';
import { TasksService } from './tasks.service';

/**
 * Tasks. Browsing is public; posting needs a registered account.
 */
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Post()
  @UseGuards(AuthGuard, UserLimitGuard)
  @LimitRule(20, DAY)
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

  @Get(':id/place')
  @UseGuards(AuthGuard)
  getPlace(@CurrentUser() user: TokenUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.tasks.getPlace(user.subject, id);
  }

  @Put(':id')
  @UseGuards(AuthGuard, UserLimitGuard)
  @LimitRule(60, HOUR)
  update(
    @CurrentUser() user: TokenUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createTaskSchema)) body: CreateTaskInput,
  ) {
    return this.tasks.update(user.subject, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  remove(@CurrentUser() user: TokenUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.tasks.remove(user.subject, id);
  }

  @Post(':id/complete')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  complete(@CurrentUser() user: TokenUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.tasks.complete(user.subject, id);
  }

  @Post(':id/cancel')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  cancel(@CurrentUser() user: TokenUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.tasks.cancel(user.subject, id);
  }
}

@Controller('me/tasks')
@UseGuards(AuthGuard)
export class MyTasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  list(@CurrentUser() user: TokenUser) {
    return this.tasks.listOwn(user.subject);
  }
}
