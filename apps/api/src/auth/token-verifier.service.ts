import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { createRemoteJWKSet, errors, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';

export interface TokenUser {
  /** The user's id at the sign-in provider (Entra External ID or Keycloak). */
  subject: string;
  email?: string;
}

// These mean we couldn't get the provider's keys, not that the token is bad.
const KEY_FETCH_ERRORS = ['ERR_JOSE_GENERIC', 'ERR_JWKS_TIMEOUT', 'ERR_JWKS_INVALID'];

/** Checks access tokens from the sign-in provider: signature, issuer, audience and expiry. */
@Injectable()
export class TokenVerifier {
  private readonly logger = new Logger(TokenVerifier.name);
  private keys?: Promise<JWTVerifyGetKey>;

  async verify(token: string): Promise<TokenUser> {
    const issuer = process.env.AUTH_ISSUER_URL;
    const audience = process.env.AUTH_AUDIENCE;
    if (!issuer || !audience) {
      // Refuse everyone rather than skip a check.
      this.logger.error('AUTH_ISSUER_URL and AUTH_AUDIENCE must both be set');
      throw new ServiceUnavailableException('Sign-in is unavailable');
    }

    let payload: JWTPayload;
    try {
      const keys = await this.getKeys(issuer);
      ({ payload } = await jwtVerify(token, keys, {
        issuer,
        audience,
        algorithms: ['RS256'],
        requiredClaims: ['sub', 'exp'],
      }));
    } catch (error) {
      if (error instanceof errors.JOSEError && !KEY_FETCH_ERRORS.includes(error.code)) {
        throw new UnauthorizedException('Invalid token');
      }
      this.logger.error('Could not load the sign-in keys', error);
      throw new ServiceUnavailableException('Sign-in is unavailable');
    }

    return {
      subject: payload.sub as string,
      // An address nobody has proved they own is ignored, so it can't be used to take someone's place.
      email:
        typeof payload.email === 'string' && payload.email_verified !== false
          ? payload.email.toLowerCase()
          : undefined,
    };
  }

  private getKeys(issuer: string): Promise<JWTVerifyGetKey> {
    this.keys ??= this.discoverKeys(issuer).catch((error: unknown) => {
      this.keys = undefined; // try again on the next request
      throw error;
    });
    return this.keys;
  }

  // OpenID Connect discovery: the provider publishes where its signing keys are.
  private async discoverKeys(issuer: string): Promise<JWTVerifyGetKey> {
    // Set when Keycloak runs beside the API, so asking it doesn't go through the internet.
    const base = process.env.AUTH_INTERNAL_URL ?? issuer;
    const url = `${base.replace(/\/$/, '')}/.well-known/openid-configuration`;
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) {
      throw new Error(`${url} returned ${response.status}`);
    }
    const config = (await response.json()) as { issuer?: string; jwks_uri?: string };
    if (config.issuer !== issuer || !config.jwks_uri) {
      throw new Error(`AUTH_ISSUER_URL doesn't match the issuer ${config.issuer} at ${url}`);
    }
    return createRemoteJWKSet(new URL(config.jwks_uri));
  }
}
