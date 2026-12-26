import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../database/prisma.service';
import { addCategory, addTask, addUser, clearDatabase, startTestApp } from '../testing/db-app';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

// Runs against Azurite as well as PostgreSQL.
describe('Account API', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const as = (user: string, method: 'get' | 'post' | 'patch' | 'delete', path: string, body = {}) =>
    request(app.getHttpServer())[method](path).set('x-test-user', user).send(body);
  const upload = async (user: string, body: Buffer = JPEG) => {
    const { photoId, uploadUrl } = (await as(user, 'post', '/me/photo/upload-url')).body;
    const res = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'x-ms-blob-type': 'BlockBlob', 'Content-Type': 'image/jpeg' },
      body: new Uint8Array(body),
    });
    expect(res.status).toBe(201);
    return photoId as string;
  };
  const photoUrl = async (user: string) =>
    (await as(user, 'get', '/me')).body.photoUrl as string | null;

  beforeAll(async () => {
    app = await startTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await clearDatabase(prisma);
    await addUser(prisma, 'sokha', 'Test Sokha');
    await addUser(prisma, 'dara', 'Test Dara');
  });

  afterAll(() => app?.close());

  it('starts without a picture, then shows the one you add', async () => {
    expect(await photoUrl('sokha')).toBeNull();
    expect(
      (await as('sokha', 'post', '/me/photo', { photoId: await upload('sokha') })).status,
    ).toBe(204);
    const res = await fetch((await photoUrl('sokha'))!);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/jpeg');
    expect(await photoUrl('dara')).toBeNull();
  });

  it('deletes the old file when you change or remove your picture', async () => {
    await as('sokha', 'post', '/me/photo', { photoId: await upload('sokha') });
    const first = (await photoUrl('sokha'))!;
    await as('sokha', 'post', '/me/photo', { photoId: await upload('sokha') });
    const second = (await photoUrl('sokha'))!;
    expect((await fetch(first)).status).toBe(404);
    expect((await fetch(second)).status).toBe(200);

    expect((await as('sokha', 'delete', '/me/photo')).status).toBe(204);
    expect(await photoUrl('sokha')).toBeNull();
    expect((await fetch(second)).status).toBe(404);
  });

  it("refuses files that aren't photos, and other people's uploads", async () => {
    const page = await upload('sokha', Buffer.from('<script>'));
    expect((await as('sokha', 'post', '/me/photo', { photoId: page })).status).toBe(400);
    const theirs = await upload('dara');
    expect((await as('sokha', 'post', '/me/photo', { photoId: theirs })).status).toBe(400);
    expect(await photoUrl('sokha')).toBeNull();
  });

  it('shows the picture with offers and on the task, to signed-in people only', async () => {
    const taskId = await addTask(app, (await addCategory(prisma)).id, 'sokha');
    for (const user of ['sokha', 'dara']) {
      await as(user, 'post', '/me/photo', { photoId: await upload(user) });
    }
    const viewer = (await as('dara', 'get', `/tasks/${taskId}/viewer`)).body;
    expect(viewer.poster).toMatchObject({ name: 'Test Sokha', photoUrl: expect.any(String) });
    await as('dara', 'post', `/tasks/${taskId}/offers`, {
      amount: 9,
      currency: 'USD',
      message: 'Hi',
    });
    const [offer] = (await as('sokha', 'get', `/tasks/${taskId}/offers`)).body;
    expect(offer.worker.photoUrl).toEqual(expect.any(String));
    const open = await request(app.getHttpServer()).get(`/tasks/${taskId}`);
    expect(JSON.stringify(open.body)).not.toContain('people');
  });

  it('changes how you use Jouy, and nothing else', async () => {
    expect((await as('sokha', 'patch', '/me', { role: 'poster', name: 'X' })).status).toBe(204);
    expect((await as('sokha', 'get', '/me')).body).toMatchObject({
      role: 'poster',
      name: 'Test Sokha',
    });
    expect((await as('sokha', 'patch', '/me', { role: 'admin' })).status).toBe(400);
    expect((await as('dara', 'get', '/me')).body.role).toBe('both');
  });

  it('waits with switching to only doing tasks until your own are finished', async () => {
    const id = await addTask(app, (await addCategory(prisma)).id, 'sokha');
    const switchTo = async (role: string) => (await as('sokha', 'patch', '/me', { role })).status;
    for (const status of ['open', 'assigned'] as const) {
      await prisma.task.update({ where: { id }, data: { status } });
      expect(await switchTo('worker')).toBe(409);
    }
    expect(await switchTo('poster')).toBe(204);
    await prisma.task.update({ where: { id }, data: { status: 'completed' } });
    expect(await switchTo('worker')).toBe(204);
  });

  it('waits with switching to only posting until the jobs you were accepted for are done', async () => {
    const id = await addTask(app, (await addCategory(prisma)).id, 'sokha');
    const offer = await as('dara', 'post', `/tasks/${id}/offers`, {
      amount: 9,
      currency: 'USD',
      message: 'Hi',
    });
    const switchRole = async () => (await as('dara', 'patch', '/me', { role: 'poster' })).status;
    await as('sokha', 'post', `/offers/${offer.body.id}/accept`);
    expect(await switchRole()).toBe(409);
    await as('sokha', 'post', `/tasks/${id}/complete`);
    expect(await switchRole()).toBe(204);
  });

  it('needs a registered account', async () => {
    const server = app.getHttpServer();
    expect((await request(server).patch('/me').send({ role: 'both' })).status).toBe(401);
    expect((await request(server).post('/me/photo/upload-url')).status).toBe(401);
    expect((await request(server).delete('/me/photo')).status).toBe(401);
    expect((await as('stranger', 'post', '/me/photo/upload-url')).status).toBe(403);
  });
});
