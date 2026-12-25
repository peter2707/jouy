import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Controller, Get, INestApplication, Logger, UseGuards } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { exportJWK, generateKeyPair, SignJWT, UnsecuredJWT, type CryptoKey } from 'jose';
import request from 'supertest';
import { AuthGuard, CurrentUser } from './auth.guard';
import { TokenVerifier, type TokenUser } from './token-verifier.service';

@Controller('whoami')
@UseGuards(AuthGuard)
class WhoAmIController {
  @Get()
  get(@CurrentUser() user: TokenUser) {
    return user;
  }
}

const AUDIENCE = 'jouy-api';

// Runs a small stand-in for the sign-in provider that publishes a real public key.
describe('AuthGuard', () => {
  let app: INestApplication;
  let provider: Server;
  let providerUp = true;
  let issuer: string;
  let privateKey: CryptoKey;

  const sign = (
    changes: { issuer?: string; audience?: string; expires?: string; claims?: object } = {},
  ) =>
    new SignJWT({ email: 'Sokha@Example.com', ...changes.claims })
      .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
      .setSubject('user-1')
      .setIssuer(changes.issuer ?? issuer)
      .setAudience(changes.audience ?? AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(changes.expires ?? '5m');

  const call = (token?: string) => {
    const req = request(app.getHttpServer()).get('/whoami');
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  beforeAll(async () => {
    const pair = await generateKeyPair('RS256');
    privateKey = pair.privateKey;
    const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'test-key', alg: 'RS256', use: 'sig' };
    provider = createServer((req, res) => {
      res.statusCode = providerUp ? 200 : 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify(
          req.url === '/keys' ? { keys: [jwk] } : { issuer, jwks_uri: `${issuer}/keys` },
        ),
      );
    });
    await new Promise<void>((done) => provider.listen(0, '127.0.0.1', done));
    issuer = `http://127.0.0.1:${(provider.address() as AddressInfo).port}`;
  });

  beforeEach(async () => {
    providerUp = true;
    process.env.AUTH_ISSUER_URL = issuer;
    process.env.AUTH_AUDIENCE = AUDIENCE;
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const moduleRef = await Test.createTestingModule({
      controllers: [WhoAmIController],
      providers: [AuthGuard, TokenVerifier],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    delete process.env.AUTH_ISSUER_URL;
    delete process.env.AUTH_AUDIENCE;
    jest.restoreAllMocks();
  });

  afterAll(() => new Promise((done) => provider.close(done)));

  it('accepts a good token and reads the user from it', async () => {
    const res = await call(await sign().sign(privateKey));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ subject: 'user-1', email: 'sokha@example.com' });
  });

  it('ignores an email address the person has not verified', async () => {
    const verified = await sign({ claims: { email_verified: true } }).sign(privateKey);
    expect((await call(verified)).body.email).toBe('sokha@example.com');
    const unverified = await sign({ claims: { email_verified: false } }).sign(privateKey);
    expect((await call(unverified)).body).toEqual({ subject: 'user-1' });
  });

  it('refuses a missing or malformed token', async () => {
    expect((await call()).status).toBe(401);
    expect((await call('not-a-token')).status).toBe(401);
  });

  it('refuses an expired token', async () => {
    expect((await call(await sign({ expires: '-1m' }).sign(privateKey))).status).toBe(401);
  });

  it('refuses a token meant for another app', async () => {
    expect((await call(await sign({ audience: 'other' }).sign(privateKey))).status).toBe(401);
  });

  it('refuses a token from another issuer', async () => {
    const token = await sign({ issuer: 'https://evil.example' }).sign(privateKey);
    expect((await call(token)).status).toBe(401);
  });

  it('refuses a token signed with a different key', async () => {
    const other = await generateKeyPair('RS256');
    expect((await call(await sign().sign(other.privateKey))).status).toBe(401);
  });

  it('refuses an unsigned token', async () => {
    const token = new UnsecuredJWT({})
      .setSubject('user-1')
      .setIssuer(issuer)
      .setAudience(AUDIENCE)
      .setExpirationTime('5m')
      .encode();
    expect((await call(token)).status).toBe(401);
  });

  it('returns 503 while the provider is down, then recovers', async () => {
    const token = await sign().sign(privateKey);
    providerUp = false;
    expect((await call(token)).status).toBe(503);
    providerUp = true;
    expect((await call(token)).status).toBe(200);
  });

  it('refuses everyone when sign-in is not configured', async () => {
    const token = await sign().sign(privateKey);
    delete process.env.AUTH_AUDIENCE;
    expect((await call(token)).status).toBe(503);
  });
});
