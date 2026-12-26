import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../database/prisma.service';
import { addCategory, addTask, addUser, clearDatabase, startTestApp } from '../testing/db-app';

const UNKNOWN = '3f0e8c1e-7d7b-4c52-9a55-0d6f3a1c2b4d';

describe('My tasks API', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let taskId: string;
  let categoryId: string;
  let edited: object;

  const as = (user: string, method: 'get' | 'put' | 'delete' | 'post', path: string, body = {}) =>
    request(app.getHttpServer())[method](path).set('x-test-user', user).send(body);
  const edit = (user: string, changes: object = {}, id = taskId) =>
    as(user, 'put', `/tasks/${id}`, { ...edited, ...changes });
  const offer = (user: string) =>
    as(user, 'post', `/tasks/${taskId}/offers`, { amount: 9, currency: 'USD', message: 'Hi' });
  const accept = async (offerId: string) =>
    expect((await as('poster', 'post', `/offers/${offerId}/accept`)).status).toBe(204);

  beforeAll(async () => {
    app = await startTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await clearDatabase(prisma);
    await addUser(prisma, 'poster', 'Test poster');
    await addUser(prisma, 'worker', 'Test worker');
    categoryId = (await addCategory(prisma)).id;
    taskId = await addTask(app, categoryId);
    edited = {
      title: 'Clean my big house',
      description: 'Four rooms',
      categoryId,
      budgetAmount: 80000,
      currency: 'KHR',
      latitude: 13.36,
      longitude: 103.86,
      addressText: 'Siem Reap',
      address: '9 New Road',
      dueDate: '2099-01-01',
    };
  });

  afterAll(() => app?.close());

  describe('list', () => {
    it('shows only your own tasks, newest first, whatever their status', async () => {
      const second = await addTask(app, categoryId);
      await addTask(app, categoryId, 'worker');
      await prisma.task.update({ where: { id: taskId }, data: { status: 'cancelled' } });
      const res = await as('poster', 'get', '/me/tasks');
      expect(res.status).toBe(200);
      expect(res.body.map((t: { id: string }) => t.id)).toEqual([second, taskId]);
      expect(res.body[1]).toMatchObject({ status: 'cancelled', photos: [], pendingOffers: 0 });
    });

    it('counts waiting offers, and says when a task can no longer be deleted', async () => {
      const { id } = (await offer('worker')).body;
      const [task] = (await as('poster', 'get', '/me/tasks')).body;
      expect(task).toMatchObject({ pendingOffers: 1, canDelete: true });
      await accept(id);
      const [after] = (await as('poster', 'get', '/me/tasks')).body;
      expect(after).toMatchObject({ pendingOffers: 0, canDelete: false });
    });

    it('needs a registered account', async () => {
      expect((await request(app.getHttpServer()).get('/me/tasks')).status).toBe(401);
      expect((await as('stranger', 'get', '/me/tasks')).status).toBe(403);
    });
  });

  it('refuses someone who only does tasks, for posting and for the list', async () => {
    const setRole = (role: 'worker' | 'poster') =>
      prisma.user.update({ where: { authSubject: 'worker' }, data: { role } });
    const post = () => as('worker', 'post', '/tasks', edited);
    await setRole('worker');
    expect((await post()).status).toBe(403);
    expect((await as('worker', 'get', '/me/tasks')).status).toBe(403);
    expect(await prisma.task.count()).toBe(1);
    await setRole('poster');
    expect((await post()).status).toBe(201);
    expect((await as('worker', 'get', '/me/tasks')).body).toHaveLength(1);
  });

  describe('edit', () => {
    it('changes every field of an open task', async () => {
      expect((await edit('poster')).status).toBe(200);
      const task = (await as('poster', 'get', `/tasks/${taskId}`)).body;
      expect(task).toMatchObject({
        title: 'Clean my big house',
        description: 'Four rooms',
        budgetAmount: 80000,
        currency: 'KHR',
        addressText: 'Siem Reap',
        dueDate: '2099-01-01',
        status: 'open',
      });
      expect((await as('poster', 'get', `/tasks/${taskId}/place`)).body).toEqual({
        address: '9 New Road',
        latitude: 13.36,
        longitude: 103.86,
      });
    });

    it('is only for the poster', async () => {
      expect((await edit('worker')).status).toBe(403);
      expect((await edit('stranger')).status).toBe(403);
      expect((await request(app.getHttpServer()).put(`/tasks/${taskId}`).send(edited)).status).toBe(
        401,
      );
      expect((await as('poster', 'get', `/tasks/${taskId}`)).body.title).toBe('Clean my apartment');
    });

    it('follows the same rules as posting', async () => {
      const res = await edit('poster', { title: 'Hi', budgetAmount: -1 });
      expect(res.status).toBe(400);
      expect(res.body.errors.map((e: { field: string }) => e.field)).toEqual([
        'title',
        'budgetAmount',
      ]);
      expect((await edit('poster', { categoryId: UNKNOWN })).status).toBe(400);
      expect((await edit('poster', {}, UNKNOWN)).status).toBe(404);
    });

    it.each(['assigned', 'completed', 'cancelled'] as const)(
      'refuses once the task is %s',
      async (status) => {
        await prisma.task.update({ where: { id: taskId }, data: { status } });
        expect((await edit('poster')).status).toBe(409);
      },
    );

    it('tells a worker that the task changed after their offer, but not one who offers later', async () => {
      await addUser(prisma, 'late', 'Test late');
      await offer('worker');
      const changed = async (user: string) =>
        (await as(user, 'get', `/tasks/${taskId}/viewer`)).body.changedSinceOffer;
      expect(await changed('worker')).toBe(false);
      await edit('poster');
      await offer('late');
      expect(await changed('worker')).toBe(true);
      expect(await changed('late')).toBe(false);
    });
  });

  describe('delete', () => {
    const remove = (user: string) => as(user, 'delete', `/tasks/${taskId}`);

    it('removes the task, its waiting offers and its photos', async () => {
      await offer('worker');
      const { photoId, uploadUrl } = (
        await as('poster', 'post', `/tasks/${taskId}/photos/upload-url`)
      ).body;
      await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'x-ms-blob-type': 'BlockBlob', 'Content-Type': 'image/jpeg' },
        body: new Uint8Array([0xff, 0xd8, 0xff, 0xe0]),
      });
      await as('poster', 'post', `/tasks/${taskId}/photos`, { photoId });
      const [{ photos }] = (await as('poster', 'get', '/me/tasks')).body;
      expect((await fetch(photos[0].url)).status).toBe(200);

      expect((await remove('poster')).status).toBe(204);
      expect((await as('poster', 'get', `/tasks/${taskId}`)).status).toBe(404);
      expect(await prisma.offer.count()).toBe(0);
      expect((await fetch(photos[0].url)).status).toBe(404);
    });

    it('is only for the poster', async () => {
      expect((await remove('worker')).status).toBe(403);
      expect((await request(app.getHttpServer()).delete(`/tasks/${taskId}`)).status).toBe(401);
      expect(await prisma.task.count()).toBe(1);
    });

    it.each(['assigned', 'completed', 'cancelled'] as const)(
      'refuses a %s task that had an accepted offer',
      async (status) => {
        await accept((await offer('worker')).body.id);
        await prisma.task.update({ where: { id: taskId }, data: { status } });
        expect((await remove('poster')).status).toBe(409);
        expect(await prisma.offer.count()).toBe(1);
      },
    );

    it('allows a cancelled task that nobody was accepted for', async () => {
      await offer('worker');
      await as('poster', 'post', `/tasks/${taskId}/cancel`);
      expect((await remove('poster')).status).toBe(204);
    });
  });
});
