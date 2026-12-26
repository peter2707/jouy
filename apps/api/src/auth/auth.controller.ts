import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Post,
  UseGuards,
} from '@nestjs/common';
import { registerSchema, type RegisterInput } from '@jouy/shared';
import { isAdmin } from '../safety/admin.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { PeopleService } from '../people/people.service';
import { AuthGuard, CurrentUser } from './auth.guard';
import type { TokenUser } from './token-verifier.service';
import { HOUR, LimitPerUser } from '../limits/user-limit.guard';

// Only what the person needs to see about themselves. auth_subject stays internal.
const PROFILE = {
  id: true,
  email: true,
  name: true,
  role: true,
  language: true,
  country: true,
  emailUpdates: true,
} as const;

@Controller()
@UseGuards(AuthGuard)
export class AuthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly people: PeopleService,
  ) {}

  /** Creates the users row after someone's first sign-in. */
  @Post('auth/register')
  @LimitPerUser(10, HOUR)
  async register(
    @CurrentUser() user: TokenUser,
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterInput,
  ) {
    if (!user.email) {
      throw new BadRequestException('The token has no email address');
    }
    try {
      return await this.prisma.user.create({
        data: { ...body, authSubject: user.subject, email: user.email },
        select: PROFILE,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('This account is already registered');
      }
      throw error;
    }
  }

  /** 404 means signed in but not registered yet. */
  @Get('me')
  async me(@CurrentUser() user: TokenUser) {
    const found = await this.prisma.user.findUnique({
      where: { authSubject: user.subject },
      select: { ...PROFILE, photoPath: true },
    });
    if (!found) {
      throw new NotFoundException('Not registered yet');
    }
    const { photoPath, ...profile } = found;
    return {
      ...profile,
      photoUrl: await this.people.photoUrl(photoPath),
      isAdmin: isAdmin(user),
    };
  }
}
