import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { TokenVerifier, type TokenUser } from './token-verifier.service';

export type AuthenticatedRequest = Request & { user: TokenUser };

/** Lets a request through only with a valid access token, and puts its user on the request. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly verifier: TokenVerifier) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '')?.[1];
    if (!token) {
      throw new UnauthorizedException('Missing token');
    }
    request.user = await this.verifier.verify(token);
    return true;
  }
}

/** The signed-in user from the token. Use only on routes protected by AuthGuard. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): TokenUser =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
