import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectThrottlerStorage, ThrottlerStorage } from '@nestjs/throttler';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../auth/auth.guard';
import { limitsAreOn } from './limits-on';

const LIMIT = 'user-limit';

/**
 * Counts by person, not by internet address: many phones in Cambodia share one address, so a strict
 * limit per address would punish strangers for each other.
 */
@Injectable()
export class UserLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectThrottlerStorage() private readonly storage: ThrottlerStorage,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rule = this.reflector.get<{ limit: number; ms: number }>(LIMIT, context.getHandler());
    if (!limitsAreOn()) {
      return true;
    }
    const http = context.switchToHttp();
    const { subject } = http.getRequest<AuthenticatedRequest>().user;
    const action = `${context.getClass().name}.${context.getHandler().name}`;
    const { totalHits, timeToExpire } = await this.storage.increment(
      `${action}:${subject}`,
      rule.ms,
      rule.limit,
      0,
      LIMIT,
    );
    if (totalHits > rule.limit) {
      http.getResponse<Response>().setHeader('Retry-After', timeToExpire);
      throw new HttpException(
        'Too many tries. Please wait and try again',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }
}

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** Only the numbers, for a route that lists UserLimitGuard itself, after AuthGuard. */
export const LimitRule = (limit: number, ms: number) => SetMetadata(LIMIT, { limit, ms });

/** At most this many times for one person. For controllers protected by AuthGuard as a whole. */
export const LimitPerUser = (limit: number, ms: number) =>
  applyDecorators(LimitRule(limit, ms), UseGuards(UserLimitGuard));
