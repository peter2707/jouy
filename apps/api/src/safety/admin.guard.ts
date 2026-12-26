import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/auth.guard';
import type { TokenUser } from '../auth/token-verifier.service';

/** Admins are a list of email addresses in the settings. The token's email is a verified one. */
export function isAdmin({ email }: TokenUser): boolean {
  const admins = (process.env.ADMIN_EMAILS ?? '')
    .toLowerCase()
    .split(',')
    .map((address) => address.trim())
    .filter(Boolean);
  return email !== undefined && admins.includes(email);
}

/** Use after AuthGuard. */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (!isAdmin(context.switchToHttp().getRequest<AuthenticatedRequest>().user)) {
      throw new ForbiddenException('Only for admins');
    }
    return true;
  }
}
