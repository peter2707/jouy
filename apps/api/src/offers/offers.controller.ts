import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { createOfferSchema, type CreateOfferInput } from '@jouy/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { TokenUser } from '../auth/token-verifier.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { OffersService } from './offers.service';
import { DAY, LimitPerUser } from '../limits/user-limit.guard';

@Controller()
@UseGuards(AuthGuard)
export class OffersController {
  constructor(private readonly offers: OffersService) {}

  @Post('tasks/:id/offers')
  @LimitPerUser(60, DAY)
  create(
    @CurrentUser() user: TokenUser,
    @Param('id', ParseUUIDPipe) taskId: string,
    @Body(new ZodValidationPipe(createOfferSchema)) body: CreateOfferInput,
  ) {
    return this.offers.create(user.subject, taskId, body);
  }

  @Get('tasks/:id/offers')
  list(@CurrentUser() user: TokenUser, @Param('id', ParseUUIDPipe) taskId: string) {
    return this.offers.listForPoster(user.subject, taskId);
  }

  @Get('tasks/:id/viewer')
  viewer(@CurrentUser() user: TokenUser, @Param('id', ParseUUIDPipe) taskId: string) {
    return this.offers.viewer(user.subject, taskId);
  }

  @Post('offers/:id/accept')
  @HttpCode(204)
  accept(@CurrentUser() user: TokenUser, @Param('id', ParseUUIDPipe) offerId: string) {
    return this.offers.accept(user.subject, offerId);
  }

  @Post('offers/:id/withdraw')
  @HttpCode(204)
  withdraw(@CurrentUser() user: TokenUser, @Param('id', ParseUUIDPipe) offerId: string) {
    return this.offers.withdraw(user.subject, offerId);
  }
}
