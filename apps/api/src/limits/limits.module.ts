import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { limitsAreOn } from './limits-on';
import { MINUTE, UserLimitGuard } from './user-limit.guard';

const PER_ADDRESS_PER_MINUTE = 600;

/**
 * Two kinds of limit. One per internet address, generous, against floods. And strict ones per
 * person on actions that could annoy others, see LimitPerUser. Counted in memory, which is right for
 * one copy of the API. Several copies would each count on their own, so they need a shared store.
 */
@Global()
@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: MINUTE, limit: PER_ADDRESS_PER_MINUTE }],
      skipIf: () => !limitsAreOn(),
      errorMessage: 'Too many requests. Please wait and try again',
    }),
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }, UserLimitGuard],
  exports: [ThrottlerModule],
})
export class LimitsModule {}
