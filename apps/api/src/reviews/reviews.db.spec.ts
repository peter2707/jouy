import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../database/prisma.service';
import { addCategory, addTask, addUser, clearDatabase, startTestApp } from '../testing/db-app';

const good = { rating: 5, comment: 'Quick and friendly' };

describe('Reviews API', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let categoryId: string;
  let taskId: string;
  let ids: Record<string, string>;

  const review = (user: string, body: object = good, id = taskId) =>
    request(app.getHttpServer()).post(`/tasks/${id}/reviews`).set('x-test-user', user).send(body);
  const get = (path: string, user: string) =>
    request(app.getHttpServer()).get(path).set('x-test-user', user);
  /** A task with an accepted worker, in the given status. */
  const addFinishedTask = async (status: 'assigned' | 'completed' | 'cancelled') => {
    const id = await addTask(app, categoryId);
    await prisma.offer.create({
      data: {
        taskId: id,
        workerId: ids.worker,
        amount: 1,
        currency: 'USD',
        message: 'x',
        status: 'accepted',
      },
    });
    await prisma.task.update({ where: { id }, data: { status } });
    return id;
  };

  beforeAll(async () => {
    app = await startTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await clearDatabase(prisma);
    ids = {};
    for (const name of ['poster', 'worker', 'rival']) {
      ids[name] = (await addUser(prisma, name, `Test ${name}`)).id;
    }
    categoryId = (await addCategory(prisma)).id;
    taskId = await addFinishedTask('completed');
  });

  afterAll(() => app?.close());

  it('lets each of the two people review the other, once', async () => {
    expect((await review('poster', { ...good, revieweeId: ids.rival })).status).toBe(201);
    expect((await review('worker', { rating: 4, comment: 'Clear' })).status).toBe(201);
    expect((await review('poster')).status).toBe(409);
    const saved = await prisma.review.findMany({ orderBy: { createdAt: 'asc' } });
    expect(saved.map((r) => [r.reviewerId, r.revieweeId])).toEqual([
      [ids.poster, ids.worker],
      [ids.worker, ids.poster],
    ]);
    const res = await get(`/tasks/${taskId}/reviews`, 'worker');
    expect(res.body).toEqual([
      expect.objectContaining({ ...good, mine: false, reviewer: { name: 'Test poster' } }),
      expect.objectContaining({ rating: 4, mine: true }),
    ]);
  });

  it('waits until the task is completed', async () => {
    for (const status of ['assigned', 'cancelled'] as const) {
      const id = await addFinishedTask(status);
      expect((await review('poster', good, id)).status).toBe(409);
      expect((await review('worker', good, id)).status).toBe(409);
    }
  });

  it('keeps everyone else out', async () => {
    expect((await review('rival')).status).toBe(403);
    expect((await review('stranger')).status).toBe(403);
    expect((await get(`/tasks/${taskId}/reviews`, 'rival')).status).toBe(403);
    const server = request(app.getHttpServer());
    expect((await server.get(`/tasks/${taskId}/reviews`)).status).toBe(401);
    expect((await server.post(`/tasks/${taskId}/reviews`)).status).toBe(401);
  });

  it('refuses ratings outside 1 to 5, in the API and in the database', async () => {
    for (const rating of [0, 6, 4.5, '5']) {
      expect((await review('poster', { ...good, rating })).status).toBe(400);
    }
    expect((await review('poster', { ...good, comment: ' ' })).status).toBe(400);
    const direct = prisma.review.create({
      data: { taskId, reviewerId: ids.poster, revieweeId: ids.worker, rating: 6, comment: 'x' },
    });
    await expect(direct).rejects.toThrow();
  });

  it("shows a worker's average rating next to their offers", async () => {
    await review('poster');
    await review('poster', { rating: 4, comment: 'Good' }, await addFinishedTask('completed'));
    const id = await addTask(app, categoryId);
    await prisma.offer.create({
      data: { taskId: id, workerId: ids.worker, amount: 1, currency: 'USD', message: 'x' },
    });
    const res = await get(`/tasks/${id}/offers`, 'poster');
    expect(res.body[0].worker).toEqual({
      id: expect.any(String),
      name: 'Test worker',
      hasProfile: false,
      photoUrl: null,
      averageRating: 4.5,
      reviewCount: 2,
    });
  });
});
