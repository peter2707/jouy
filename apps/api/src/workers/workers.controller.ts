import { Body, Controller, Get, Param, ParseUUIDPipe, Put, UseGuards } from '@nestjs/common';
import { workerProfileSchema, type WorkerProfile } from '@jouy/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { TokenUser } from '../auth/token-verifier.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { WorkersService } from './workers.service';
import { HOUR, LimitPerUser } from '../limits/user-limit.guard';

@Controller()
@UseGuards(AuthGuard)
export class WorkersController {
  constructor(private readonly workers: WorkersService) {}

  // The person comes from the token, never the address, so nobody can edit someone else's profile.
  @Get('me/worker-profile')
  getOwn(@CurrentUser() user: TokenUser) {
    return this.workers.getOwn(user.subject);
  }

  @Put('me/worker-profile')
  @LimitPerUser(30, HOUR)
  saveOwn(
    @CurrentUser() user: TokenUser,
    @Body(new ZodValidationPipe(workerProfileSchema)) body: WorkerProfile,
  ) {
    return this.workers.saveOwn(user.subject, body);
  }

  @Get('workers/:id')
  getPublic(@CurrentUser() user: TokenUser, @Param('id', ParseUUIDPipe) workerId: string) {
    return this.workers.getPublic(user.subject, workerId);
  }
}
