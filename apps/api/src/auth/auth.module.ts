import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { RegisteredUsers } from './registered-users.service';
import { TokenVerifier } from './token-verifier.service';

/**
 * Sign-up and sign-in. Passwords are never stored here: Entra External ID handles them, and
 * this module checks the access tokens it issues.
 */
@Module({
  controllers: [AuthController],
  providers: [TokenVerifier, AuthGuard, RegisteredUsers],
  exports: [TokenVerifier, AuthGuard, RegisteredUsers],
})
export class AuthModule {}
