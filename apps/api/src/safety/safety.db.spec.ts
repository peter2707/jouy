import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../database/prisma.service';
import { addCategory, addTask, addUser, clearDatabase, startTestApp } from '../testing/db-app';

describe('Safety API', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let categoryId: string;
  let taskId: string;
  let ids: Record<string, string>;

  type Method = 'get' | 'post' | 'put' | 'delete';
  const as = (user: string, method: Method, path: string, body = {}) =>
    request(app.getHttpServer())[method](path).set('x-test-user', user).send(body);
  const offer = (user: string, task = taskId) =>
    as(user, 'post', `/tasks/${task}/offers`, { amount: 9, currency: 'USD', message: 'Call me' });
  const accept = async (user: string, task = taskId) =>
    expect(
      (await as('poster', 'post', `/offers/${(await offer(user, task)).body.id}/accept`)).status,
    ).toBe(204);
  const say = (user: string, body = 'My number is 1') =>
    as(user, 'post', `/tasks/${taskId}/messages`, { body });

  beforeAll(async () => {
    app = await startTestApp();
    prisma = app.get(PrismaService);
    process.env.ADMIN_EMAILS = 'someone@else.test, Boss@example.test';
  });

  beforeEach(async () => {
    await clearDatabase(prisma);
    ids = {};
    for (const name of ['poster', 'worker', 'rival', 'boss']) {
      ids[name] = (await addUser(prisma, name, `Test ${name}`)).id;
    }
    categoryId = (await addCategory(prisma)).id;
    taskId = await addTask(app, categoryId);
  });

  afterAll(async () => {
    delete process.env.ADMIN_EMAILS;
    await app?.close();
  });

  describe('reports', () => {
    const report = (user: string, target: object, changes: object = {}) =>
      as(user, 'post', '/reports', {
        reason: 'scam',
        details: ' Asks for money ',
        ...target,
        ...changes,
      });

    it('reach only admins, and survive the task being deleted', async () => {
      expect((await report('worker', { taskId })).status).toBe(204);
      expect((await report('worker', { personId: ids.poster })).status).toBe(204);
      await as('poster', 'delete', `/tasks/${taskId}`);
      for (const user of ['poster', 'worker', 'stranger']) {
        expect((await as(user, 'get', '/admin/reports')).status).toBe(403);
      }
      expect((await request(app.getHttpServer()).get('/admin/reports')).status).toBe(401);
      const list = (await as('boss', 'get', '/admin/reports')).body;
      expect(list).toEqual([
        expect.objectContaining({
          about: 'Clean my apartment',
          taskId: null,
          details: 'Asks for money',
          reporterName: 'Test worker',
          handledAt: null,
        }),
        expect.objectContaining({ about: 'Test poster', personId: ids.poster }),
      ]);
      expect((await as('worker', 'post', `/admin/reports/${list[0].id}/handled`)).status).toBe(403);
      expect((await as('boss', 'post', `/admin/reports/${list[0].id}/handled`)).status).toBe(204);
      const after = (await as('boss', 'get', '/admin/reports')).body;
      expect(after.map((r: { about: string }) => r.about)).toEqual([
        'Test poster',
        'Clean my apartment',
      ]);
    });

    it('need one real target and a reason', async () => {
      expect((await report('worker', {})).status).toBe(400);
      expect((await report('worker', { taskId, personId: ids.poster })).status).toBe(400);
      expect((await report('worker', { taskId }, { reason: 'boring' })).status).toBe(400);
      expect((await report('worker', { taskId: ids.poster })).status).toBe(404);
      expect((await report('stranger', { taskId })).status).toBe(403);
    });

    it('nobody is an admin when none are set', async () => {
      const admins = process.env.ADMIN_EMAILS;
      process.env.ADMIN_EMAILS = '';
      expect((await as('boss', 'get', '/admin/reports')).status).toBe(403);
      process.env.ADMIN_EMAILS = admins;
    });
  });

  describe('blocks', () => {
    const block = (user: string, other: string) => as(user, 'put', `/me/blocks/${ids[other]}`);

    it('stop offers in both directions, and end the ones waiting', async () => {
      await offer('worker');
      await offer('rival');
      expect((await block('poster', 'worker')).status).toBe(204);
      const offers = (await as('poster', 'get', `/tasks/${taskId}/offers`)).body;
      expect(offers.map((o: { status: string }) => o.status)).toEqual(['declined', 'pending']);

      const another = await addTask(app, categoryId);
      expect((await offer('worker', another)).status).toBe(403);
      const theirs = await addTask(app, categoryId, 'worker');
      expect((await offer('poster', theirs)).status).toBe(403);
      expect((await offer('rival', another)).status).toBe(201);
    });

    it('stop messages, even in a job that was already agreed', async () => {
      await accept('worker');
      expect((await say('worker')).status).toBe(201);
      await block('poster', 'worker');
      expect((await say('worker')).status).toBe(403);
      expect((await say('poster')).status).toBe(403);
      expect((await as('poster', 'get', `/tasks/${taskId}/messages`)).body).toHaveLength(1);
    });

    it('can be listed and undone, only by the person who made them', async () => {
      await block('poster', 'worker');
      await block('poster', 'worker');
      expect((await as('poster', 'get', '/me/blocks')).body).toEqual([
        { id: ids.worker, name: 'Test worker' },
      ]);
      expect((await as('worker', 'get', '/me/blocks')).body).toEqual([]);
      await as('worker', 'delete', `/me/blocks/${ids.poster}`);
      expect((await offer('worker')).status).toBe(403);
      expect((await as('poster', 'delete', `/me/blocks/${ids.worker}`)).status).toBe(204);
      expect((await offer('worker')).status).toBe(201);
      expect((await block('poster', 'poster')).status).toBe(400);
      expect((await as('poster', 'put', `/me/blocks/${taskId}`)).status).toBe(404);
    });
  });

  describe('deleting an account', () => {
    /** Every text in every table, to prove that something is really gone. */
    const everything = async () =>
      JSON.stringify([
        await prisma.user.findMany(),
        await prisma.workerProfile.findMany(),
        await prisma.task.findMany(),
        await prisma.offer.findMany(),
        await prisma.message.findMany(),
        await prisma.review.findMany(),
      ]);

    it('erases a poster, but keeps the stars they gave', async () => {
      await accept('worker');
      await say('poster', 'The gate code is 4321');
      await as('poster', 'post', `/tasks/${taskId}/complete`);
      await as('poster', 'post', `/tasks/${taskId}/reviews`, { rating: 5, comment: 'Lovely Sok' });
      await addTask(app, categoryId); // open, so nobody else needs it

      expect((await as('poster', 'delete', '/me')).status).toBe(204);
      expect(await everything()).not.toMatch(
        /Test poster|poster@|"poster"|Street 278|gate code|Lovely/,
      );
      expect(await prisma.task.count()).toBe(1);
      expect((await as('poster', 'get', '/me')).status).toBe(404);
      const [job] = (await as('worker', 'get', '/me/jobs')).body;
      expect(job).toMatchObject({ status: 'completed', poster: { name: 'Deleted account' } });
      const { body } = await as('worker', 'get', `/tasks/${taskId}/reviews`);
      expect(body[0]).toMatchObject({ rating: 5, comment: '' });
    });

    it('cancels a job the poster leaves in the middle', async () => {
      await accept('worker');
      await as('poster', 'delete', '/me');
      expect((await as('worker', 'get', '/me/jobs')).body[0].status).toBe('cancelled');
    });

    it("opens a worker's current job again, without their chat", async () => {
      await as('worker', 'put', '/me/worker-profile', {
        skills: ['cleaning'],
        bio: 'Ask for worker',
        latitude: 11.5,
        longitude: 104.9,
        serviceRadiusKm: 5,
      });
      await accept('worker');
      await say('worker');
      expect((await as('worker', 'delete', '/me')).status).toBe(204);
      expect(await everything()).not.toMatch(
        /Test worker|worker@|"worker"|My number|Call me|Ask for/,
      );
      expect((await as('poster', 'get', `/tasks/${taskId}`)).body.status).toBe('open');
      await accept('rival');
      expect((await as('rival', 'get', `/tasks/${taskId}/messages`)).body).toEqual([]);
    });

    it('keeps reports about them, and lets them start again', async () => {
      await as('rival', 'post', '/reports', { personId: ids.worker, reason: 'scam', details: '' });
      await as('worker', 'delete', '/me');
      expect((await as('boss', 'get', '/admin/reports')).body[0].about).toBe('Test worker');
      const again = await as('worker', 'post', '/auth/register', {
        name: 'New name',
        role: 'both',
        language: 'km',
        country: 'KH',
      });
      expect(again.status).toBe(201);
      expect(again.body.id).not.toBe(ids.worker);
    });

    it('needs a registered account', async () => {
      expect((await request(app.getHttpServer()).delete('/me')).status).toBe(401);
      expect((await as('stranger', 'delete', '/me')).status).toBe(403);
    });
  });
});
