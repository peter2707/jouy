import { Module } from '@nestjs/common';

/**
 * Sign-up and sign-in.
 *
 * TODO(feature: sign-up), see docs/first-feature.md:
 * - Validate the access token from Entra External ID on every request (a guard).
 * - POST /auth/register: create the users row for a new sign-in (role, language).
 * - GET /me: return the signed-in user.
 *
 * Passwords are never stored here: Entra External ID handles them.
 */
@Module({})
export class AuthModule {}
