import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../database/prisma.service';
import { addCategory, addTask, addUser, clearDatabase, startTestApp } from '../testing/db-app';

const UNKNOWN = '3f0e8c1e-7d7b-4c52-9a55-0d6f3a1c2b4d';
const good = { amount: 1200, currency: 'USD', message: 'I can come tomorrow' };

describe('Offers API', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let taskId: string;

  const get = (path: string, user: string) =>
    request(app.getHttpServer()).get(path).set('x-test-user', user);
  const post = (path: string, user: string, body: object = {}) =>
    request(app.getHttpServer()).post(path).set('x-test-user', user).send(body);
  const offer = async (user: string) => {
    const res = await post(`/tasks/${taskId}/offers`, user, good);
    expect(res.status).toBe(201);
    return res.body.id as string;
  };
  const offerStatus = async (id: string) =>
    (await prisma.offer.findUniqueOrThrow({ where: { id } })).status;
  const taskStatus = async () =>
    (await prisma.task.findUniqueOrThrow({ where: { id: taskId } })).status;

  beforeAll(async () => {
    app = await startTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await clearDatabase(prisma);
    for (const name of ['poster', 'worker', 'rival']) {
      await addUser(prisma, name, `Test ${name}`);
    }
    const category = await addCategory(prisma);
    taskId = await addTask(app, category.id);
  });

  afterAll(() => app?.close());

  it('needs a token on every route', async () => {
    const server = request(app.getHttpServer());
    expect((await server.get(`/tasks/${taskId}/offers`)).status).toBe(401);
    expect((await server.get(`/tasks/${taskId}/viewer`)).status).toBe(401);
    expect((await server.post(`/tasks/${taskId}/offers`)).status).toBe(401);
    expect((await server.post(`/offers/${UNKNOWN}/accept`)).status).toBe(401);
    expect((await server.post(`/offers/${UNKNOWN}/withdraw`)).status).toBe(401);
  });

  it('lets a worker make one offer, always as themselves and pending', async () => {
    const res = await post(`/tasks/${taskId}/offers`, 'worker', {
      ...good,
      status: 'accepted',
      workerId: UNKNOWN,
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ ...good, status: 'pending' });
    expect((await post(`/tasks/${taskId}/offers`, 'worker', good)).status).toBe(409);
    const viewer = await get(`/tasks/${taskId}/viewer`, 'worker');
    expect(viewer.body).toMatchObject({ isPoster: false, myOffer: { id: res.body.id } });
  });

  it('refuses offers on your own task, on an unknown task, or before registering', async () => {
    expect((await post(`/tasks/${taskId}/offers`, 'poster', good)).status).toBe(403);
    expect((await post(`/tasks/${UNKNOWN}/offers`, 'worker', good)).status).toBe(404);
    expect((await post(`/tasks/${taskId}/offers`, 'stranger', good)).status).toBe(403);
  });

  it('returns 400 naming each bad field', async () => {
    const res = await post(`/tasks/${taskId}/offers`, 'worker', {
      amount: 0,
      currency: 'THB',
      message: ' ',
    });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e: { field: string }) => e.field)).toEqual([
      'amount',
      'currency',
      'message',
    ]);
  });

  it('refuses someone who only posts tasks, until they switch', async () => {
    const offer = () =>
      request(app.getHttpServer())
        .post(`/tasks/${taskId}/offers`)
        .set('x-test-user', 'worker')
        .send({ amount: 1000, currency: 'USD', message: 'I can help' });
    const setRole = (role: 'poster' | 'both') =>
      prisma.user.update({ where: { authSubject: 'worker' }, data: { role } });
    await setRole('poster');
    expect((await offer()).status).toBe(403);
    expect(await prisma.offer.count()).toBe(0);
    await setRole('both');
    expect((await offer()).status).toBe(201);
  });

  it('shows offers only to the poster, without emails', async () => {
    await offer('worker');
    expect((await get(`/tasks/${taskId}/offers`, 'worker')).status).toBe(403);
    expect((await get(`/tasks/${taskId}/offers`, 'rival')).status).toBe(403);
    const res = await get(`/tasks/${taskId}/offers`, 'poster');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].worker).toEqual({
      id: expect.any(String),
      name: 'Test worker',
      hasProfile: false,
      photoUrl: null,
      averageRating: null,
      reviewCount: 0,
    });
    expect(JSON.stringify(res.body)).not.toContain('@');
    expect((await get(`/tasks/${taskId}/viewer`, 'poster')).body).toEqual({
      isPoster: true,
      poster: {
        id: expect.any(String),
        name: 'Test poster',
        photoUrl: null,
        averageRating: null,
        reviewCount: 0,
      },
      myOffer: null,
      changedSinceOffer: false,
    });
  });

  it('accepting assigns the task and declines the other offers', async () => {
    const chosen = await offer('worker');
    const other = await offer('rival');
    expect((await post(`/offers/${chosen}/accept`, 'worker')).status).toBe(403);
    expect((await post(`/offers/${chosen}/accept`, 'rival')).status).toBe(403);
    expect((await post(`/offers/${chosen}/accept`, 'poster')).status).toBe(204);
    expect(await offerStatus(chosen)).toBe('accepted');
    expect(await offerStatus(other)).toBe('declined');
    expect(await taskStatus()).toBe('assigned');

    expect((await post(`/offers/${other}/accept`, 'poster')).status).toBe(409);
    await addUser(prisma, 'late', 'Test late');
    expect((await post(`/tasks/${taskId}/offers`, 'late', good)).status).toBe(409);
  });

  it('accepts only one offer when two arrive at the same moment', async () => {
    const ids = [await offer('worker'), await offer('rival')];
    // Hold the task until both requests are in progress, so they really overlap.
    let accepting: Promise<request.Response[]> | undefined;
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM tasks WHERE id = ${taskId}::uuid FOR UPDATE`;
      accepting = Promise.all(ids.map((id) => post(`/offers/${id}/accept`, 'poster')));
      await new Promise((done) => setTimeout(done, 300));
    });
    const results = await accepting!;
    expect(results.map((r) => r.status).sort()).toEqual([204, 409]);
    expect(await prisma.offer.count({ where: { taskId, status: 'accepted' } })).toBe(1);
  });

  it('lets only the worker withdraw, and only while pending', async () => {
    const withdrawn = await offer('worker');
    expect((await post(`/offers/${withdrawn}/withdraw`, 'rival')).status).toBe(403);
    expect((await post(`/offers/${withdrawn}/withdraw`, 'poster')).status).toBe(403);
    expect((await post(`/offers/${withdrawn}/withdraw`, 'worker')).status).toBe(204);
    expect((await post(`/offers/${withdrawn}/withdraw`, 'worker')).status).toBe(409);
    expect((await post(`/offers/${withdrawn}/accept`, 'poster')).status).toBe(409);
    expect(await taskStatus()).toBe('open');

    const accepted = await offer('rival');
    await post(`/offers/${accepted}/accept`, 'poster');
    expect((await post(`/offers/${accepted}/withdraw`, 'rival')).status).toBe(409);
    expect(await offerStatus(withdrawn)).toBe('withdrawn');
  });

  it('returns 404 for an unknown offer', async () => {
    expect((await post(`/offers/${UNKNOWN}/accept`, 'poster')).status).toBe(404);
    expect((await post(`/offers/${UNKNOWN}/withdraw`, 'worker')).status).toBe(404);
  });

  it('lets only the poster complete a task, and only once it is assigned', async () => {
    const id = await offer('worker');
    expect((await post(`/tasks/${taskId}/complete`, 'poster')).status).toBe(409);
    await post(`/offers/${id}/accept`, 'poster');
    expect((await request(app.getHttpServer()).post(`/tasks/${taskId}/complete`)).status).toBe(401);
    expect((await post(`/tasks/${taskId}/complete`, 'worker')).status).toBe(403);
    expect((await post(`/tasks/${taskId}/complete`, 'poster')).status).toBe(204);
    expect(await taskStatus()).toBe('completed');
    expect((await post(`/tasks/${taskId}/cancel`, 'poster')).status).toBe(409);
    expect((await post(`/tasks/${UNKNOWN}/complete`, 'poster')).status).toBe(404);
  });

  it('lets only the poster cancel, while open or assigned, declining pending offers', async () => {
    const pending = await offer('worker');
    expect((await request(app.getHttpServer()).post(`/tasks/${taskId}/cancel`)).status).toBe(401);
    expect((await post(`/tasks/${taskId}/cancel`, 'worker')).status).toBe(403);
    expect((await post(`/tasks/${taskId}/cancel`, 'poster')).status).toBe(204);
    expect(await taskStatus()).toBe('cancelled');
    expect(await offerStatus(pending)).toBe('declined');
    expect((await post(`/tasks/${taskId}/offers`, 'rival', good)).status).toBe(409);
    expect((await post(`/tasks/${taskId}/cancel`, 'poster')).status).toBe(409);

    const [{ id: categoryId }] = await prisma.category.findMany();
    taskId = await addTask(app, categoryId);
    await post(`/offers/${await offer('worker')}/accept`, 'poster');
    expect((await post(`/tasks/${taskId}/cancel`, 'poster')).status).toBe(204);
    expect(await taskStatus()).toBe('cancelled');
  });
});
