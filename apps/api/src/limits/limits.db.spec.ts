import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../database/prisma.service';
import { addCategory, addTask, addUser, clearDatabase, startTestApp } from '../testing/db-app';

describe('Limits', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let taskId: string;

  const say = (user: string) =>
    request(app.getHttpServer())
      .post(`/tasks/${taskId}/messages`)
      .set('x-test-user', user)
      .send({ body: 'Hi' });

  beforeAll(async () => {
    app = await startTestApp();
    prisma = app.get(PrismaService);
    await clearDatabase(prisma);
    await addUser(prisma, 'poster', 'Test poster');
    const { id: workerId } = await addUser(prisma, 'worker', 'Test worker');
    taskId = await addTask(app, (await addCategory(prisma)).id);
    await prisma.offer.create({
      data: { taskId, workerId, amount: 1, currency: 'USD', message: 'x', status: 'accepted' },
    });
    process.env.RATE_LIMITS = 'on';
  });

  afterAll(async () => {
    process.env.RATE_LIMITS = 'off';
    await app?.close();
  });

  it('stops one person from flooding another with messages, but not anyone else', async () => {
    for (let i = 0; i < 30; i++) {
      expect((await say('poster')).status).toBe(201);
    }
    const refused = await say('poster');
    expect(refused.status).toBe(429);
    expect(Number(refused.headers['retry-after'])).toBeGreaterThan(0);
    expect((await say('worker')).status).toBe(201);
    expect(await prisma.message.count()).toBe(31);
  });

  it('stops a flood from one address, but never the health check', async () => {
    const statuses = new Set<number>();
    for (let batch = 0; batch < 13; batch++) {
      const results = await Promise.all(
        Array.from({ length: 50 }, () => request(app.getHttpServer()).get('/categories')),
      );
      results.forEach((res) => statuses.add(res.status));
    }
    expect(statuses).toEqual(new Set([200, 429]));
    expect((await request(app.getHttpServer()).get('/health')).status).toBe(200);
  });
});
