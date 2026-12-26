import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../database/prisma.service';
import { addCategory, addTask, addUser, clearDatabase, startTestApp } from '../testing/db-app';

describe('My jobs and updates API', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let taskId: string;

  const as = (user: string, method: 'get' | 'post' | 'put', path: string, body = {}) =>
    request(app.getHttpServer())[method](path).set('x-test-user', user).send(body);
  const updates = async (user: string) => (await as(user, 'get', '/me/updates')).body;
  const jobs = async (user: string) => (await as(user, 'get', '/me/jobs')).body;
  const offer = async (user: string) =>
    (
      await as(user, 'post', `/tasks/${taskId}/offers`, {
        amount: 900,
        currency: 'USD',
        message: 'Hi',
      })
    ).body as { id: string; createdAt: string };
  const say = async (user: string, body: string) =>
    (await as(user, 'post', `/tasks/${taskId}/messages`, { body })).body as { createdAt: string };
  const see = (user: string, at: string | null) => as(user, 'put', `/tasks/${taskId}/seen`, { at });
  const accept = async (offerId: string) =>
    expect((await as('poster', 'post', `/offers/${offerId}/accept`)).status).toBe(204);

  beforeAll(async () => {
    app = await startTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await clearDatabase(prisma);
    for (const name of ['poster', 'worker', 'rival']) {
      await addUser(prisma, name, `Test ${name}`);
    }
    taskId = await addTask(app, (await addCategory(prisma)).id);
  });

  afterAll(() => app?.close());

  it("tells the poster about a new offer until they've seen it", async () => {
    expect(await updates('poster')).toEqual({ tasks: 0, jobs: 0 });
    const { createdAt } = await offer('worker');
    expect(await updates('poster')).toEqual({ tasks: 1, jobs: 0 });
    expect((await see('poster', createdAt)).status).toBe(204);
    expect(await updates('poster')).toEqual({ tasks: 0, jobs: 0 });
    await offer('rival');
    expect(await updates('poster')).toEqual({ tasks: 1, jobs: 0 });
  });

  it('tells the accepted worker, and only them, until they open the task', async () => {
    const { id } = await offer('worker');
    await offer('rival');
    expect(await updates('worker')).toEqual({ tasks: 0, jobs: 0 });
    await accept(id);
    expect(await updates('worker')).toEqual({ tasks: 0, jobs: 1 });
    expect(await updates('rival')).toEqual({ tasks: 0, jobs: 0 });
    expect((await jobs('worker'))[0].justAccepted).toBe(true);

    await see('worker', null);
    expect(await updates('worker')).toEqual({ tasks: 0, jobs: 0 });
    expect((await jobs('worker'))[0].justAccepted).toBe(false);
  });

  it('counts messages from the other person, for both sides', async () => {
    await accept((await offer('worker')).id);
    await see('worker', null);
    await say('poster', 'One');
    const last = await say('poster', 'Two');
    expect((await jobs('worker'))[0].unreadMessages).toBe(2);
    expect(await updates('worker')).toEqual({ tasks: 0, jobs: 1 });
    expect(await updates('poster')).toEqual({ tasks: 0, jobs: 0 });

    await see('worker', last.createdAt);
    expect(await updates('worker')).toEqual({ tasks: 0, jobs: 0 });
    await say('worker', 'Hello');
    expect((await as('poster', 'get', '/me/tasks')).body[0].unreadMessages).toBe(1);
    expect(await updates('poster')).toEqual({ tasks: 1, jobs: 0 });
  });

  it('never forgets, and never marks messages that come later', async () => {
    await accept((await offer('worker')).id);
    const first = await say('poster', 'One');
    await see('worker', '2999-01-01T00:00:00.000Z');
    await see('worker', first.createdAt); // an older page, still open in another tab
    expect(await updates('worker')).toEqual({ tasks: 0, jobs: 0 });
    await say('poster', 'Two');
    expect(await updates('worker')).toEqual({ tasks: 0, jobs: 1 });
  });

  it('lists your offers with the current job first, and nobody else', async () => {
    const { id } = await offer('worker');
    await offer('rival');
    await accept(id);
    const second = await addTask(app, (await prisma.category.findFirstOrThrow()).id);
    await as('worker', 'post', `/tasks/${second}/offers`, {
      amount: 5,
      currency: 'USD',
      message: 'Hi',
    });
    const list = await jobs('worker');
    expect(list.map((job: { id: string }) => job.id)).toEqual([taskId, second]);
    expect(list[0]).toMatchObject({
      status: 'assigned',
      offer: { amount: 900, currency: 'USD', status: 'accepted' },
      poster: { name: 'Test poster', photoUrl: null },
      photos: [],
    });
    expect(JSON.stringify(list)).not.toMatch(/@|Street 278|posterId/);
    expect((await jobs('rival'))[0].offer.status).toBe('declined');
    expect(await jobs('poster')).toEqual([]);
  });

  it('still lists a job after switching to only posting tasks', async () => {
    await accept((await offer('worker')).id);
    await as('worker', 'get', '/me');
    await prisma.user.update({ where: { authSubject: 'worker' }, data: { role: 'poster' } });
    expect(await jobs('worker')).toHaveLength(1);
  });

  it('refuses people who are not part of the task', async () => {
    await accept((await offer('worker')).id);
    expect((await see('rival', null)).status).toBe(403);
    expect((await see('stranger', null)).status).toBe(403);
    expect((await as('worker', 'put', `/tasks/${taskId}/seen`, { at: 'soon' })).status).toBe(400);
    const server = app.getHttpServer();
    for (const path of ['/me/jobs', '/me/updates']) {
      expect((await request(server).get(path)).status).toBe(401);
    }
    expect((await request(server).put(`/tasks/${taskId}/seen`).send({ at: null })).status).toBe(
      401,
    );
  });
});
