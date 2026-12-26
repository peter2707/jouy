import { ExecutionContext, Global, INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { LimitsModule } from '../limits/limits.module';
import { AuthenticatedRequest, AuthGuard } from './auth.guard';
import { AuthModule } from './auth.module';
import type { TokenUser } from './token-verifier.service';

const prisma = { user: { create: jest.fn(), findUnique: jest.fn() } };

@Global()
@Module({
  providers: [{ provide: PrismaService, useValue: prisma }],
  exports: [PrismaService],
})
class FakeDatabaseModule {}

const body = { name: ' Sokha ', role: 'both', language: 'km', country: 'KH' };

describe('AuthController', () => {
  let app: INestApplication;
  let user: TokenUser;

  const start = async (fakeGuard: boolean) => {
    const builder = Test.createTestingModule({
      imports: [FakeDatabaseModule, LimitsModule, AuthModule],
    });
    if (fakeGuard) {
      builder.overrideGuard(AuthGuard).useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<AuthenticatedRequest>().user = user;
          return true;
        },
      });
    }
    app = (await builder.compile()).createNestApplication();
    await app.init();
    return request(app.getHttpServer());
  };

  beforeEach(() => {
    jest.resetAllMocks();
    user = { subject: 'user-1', email: 'sokha@example.com' };
  });

  afterEach(() => app.close());

  it('needs a token on both routes', async () => {
    const api = await start(false);
    expect((await api.get('/me')).status).toBe(401);
    expect((await api.post('/auth/register').send(body)).status).toBe(401);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('registers with the id and email from the token, not the body', async () => {
    prisma.user.create.mockResolvedValue({ id: 'new' });
    const api = await start(true);
    const res = await api
      .post('/auth/register')
      .send({ ...body, email: 'someone@else.com', authSubject: 'user-2', id: 'mine' });
    expect(res.status).toBe(201);
    expect(prisma.user.create.mock.calls[0][0].data).toEqual({
      name: 'Sokha',
      role: 'both',
      language: 'km',
      country: 'KH',
      authSubject: 'user-1',
      email: 'sokha@example.com',
    });
  });

  it('returns 400 naming each bad field', async () => {
    const api = await start(true);
    const res = await api
      .post('/auth/register')
      .send({ name: ' ', role: 'admin', language: 'fr', country: 'US' });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e: { field: string }) => e.field)).toEqual([
      'name',
      'role',
      'language',
      'country',
    ]);
    expect((await api.post('/auth/register')).status).toBe(400);
  });

  it('returns 400 when the token has no email', async () => {
    user = { subject: 'user-1' };
    const api = await start(true);
    expect((await api.post('/auth/register').send(body)).status).toBe(400);
  });

  it('returns 409 when already registered', async () => {
    prisma.user.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: 'x' }),
    );
    const api = await start(true);
    expect((await api.post('/auth/register').send(body)).status).toBe(409);
  });

  it('returns the profile, or 404 before registering', async () => {
    const api = await start(true);
    prisma.user.findUnique.mockResolvedValueOnce(null);
    expect((await api.get('/me')).status).toBe(404);
    prisma.user.findUnique.mockResolvedValueOnce({ id: '1', name: 'Sokha' });
    const res = await api.get('/me');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: '1', name: 'Sokha', photoUrl: null, isAdmin: false });
    expect(prisma.user.findUnique.mock.calls[0][0].where).toEqual({ authSubject: 'user-1' });
  });
});
