import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { createReviewSchema, type CreateReviewInput } from '@jouy/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { TokenUser } from '../auth/token-verifier.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ReviewsService } from './reviews.service';
import { HOUR, LimitPerUser } from '../limits/user-limit.guard';

@Controller('tasks/:id/reviews')
@UseGuards(AuthGuard)
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  list(@CurrentUser() user: TokenUser, @Param('id', ParseUUIDPipe) taskId: string) {
    return this.reviews.list(user.subject, taskId);
  }

  @Post()
  @LimitPerUser(20, HOUR)
  create(
    @CurrentUser() user: TokenUser,
    @Param('id', ParseUUIDPipe) taskId: string,
    @Body(new ZodValidationPipe(createReviewSchema)) body: CreateReviewInput,
  ) {
    return this.reviews.create(user.subject, taskId, body);
  }
}
