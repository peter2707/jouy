import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../database/prisma.service';
import { addCategory, addTask, addUser, clearDatabase, startTestApp } from '../testing/db-app';

const UNKNOWN = '3f0e8c1e-7d7b-4c52-9a55-0d6f3a1c2b4d';

describe('Messages API', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let taskId: string;
  let ids: Record<string, string>;

  const list = (user: string, id = taskId) =>
    request(app.getHttpServer()).get(`/tasks/${id}/messages`).set('x-test-user', user);
  const send = (user: string, body: string, id = taskId) =>
    request(app.getHttpServer())
      .post(`/tasks/${id}/messages`)
      .set('x-test-user', user)
      .send({ body });
  const addOffer = (worker: string, status: 'pending' | 'accepted' | 'declined') =>
    prisma.offer.create({
      data: { taskId, workerId: ids[worker], amount: 1, currency: 'USD', message: 'x', status },
    });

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
    taskId = await addTask(app, (await addCategory(prisma)).id);
  });

  afterAll(() => app?.close());

  it('lets the poster and accepted worker talk, in order, without emails or ids', async () => {
    await addOffer('worker', 'accepted');
    expect((await send('poster', ' Hello ')).status).toBe(201);
    expect((await send('worker', 'Hi there')).status).toBe(201);
    const res = await list('worker');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      expect.objectContaining({ body: 'Hello', mine: false, sender: { name: 'Test poster' } }),
      expect.objectContaining({ body: 'Hi there', mine: true, sender: { name: 'Test worker' } }),
    ]);
    expect(JSON.stringify(res.body)).not.toContain('@');
    expect(res.body[0]).not.toHaveProperty('senderId');
  });

  it('keeps everyone else out', async () => {
    await addOffer('worker', 'accepted');
    await addOffer('rival', 'declined');
    await send('poster', 'Private');
    for (const user of ['rival', 'stranger']) {
      expect((await list(user)).status).toBe(403);
      expect((await send(user, 'Let me in')).status).toBe(403);
    }
    const server = request(app.getHttpServer());
    expect((await server.get(`/tasks/${taskId}/messages`)).status).toBe(401);
    expect((await server.post(`/tasks/${taskId}/messages`)).status).toBe(401);
    expect(await prisma.message.count()).toBe(1);
  });

  it('stays closed until an offer is accepted', async () => {
    await addOffer('worker', 'pending');
    expect((await send('poster', 'Hello')).status).toBe(403);
    expect((await send('worker', 'Hello')).status).toBe(403);
  });

  it('refuses empty and very long messages, and unknown tasks', async () => {
    await addOffer('worker', 'accepted');
    expect((await send('poster', '   ')).status).toBe(400);
    expect((await send('poster', 'x'.repeat(1001))).status).toBe(400);
    expect((await send('poster', 'Hello', UNKNOWN)).status).toBe(404);
  });
});
