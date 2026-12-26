import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PhotoStorage } from '../photos/photo-storage.service';
import { addTask, addUser, clearDatabase, startTestApp } from '../testing/db-app';
import { addDemo, removeDemo } from './demo-data';
import { PrismaService } from './prisma.service';

describe('Demo data', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let storage: PhotoStorage;
  const get = (path: string) =>
    request(app.getHttpServer()).get(path).set('x-test-user', 'visitor');
  const nearby = async () =>
    (await get('/tasks?lat=11.5564&lng=104.9282&radiusKm=25')).body as {
      id: string;
      title: string;
      budgetAmount: number;
      currency: string;
    }[];

  beforeAll(async () => {
    app = await startTestApp();
    prisma = app.get(PrismaService);
    storage = app.get(PhotoStorage);
  });

  beforeEach(async () => {
    await clearDatabase(prisma);
    await prisma.category.createMany({
      data: ['cleaning', 'repairs', 'moving', 'delivery', 'tutoring'].map((slug) => ({
        slug,
        nameEn: slug,
        nameKm: slug,
        nameZh: slug,
      })),
    });
    await addUser(prisma, 'visitor', 'Real visitor');
  });

  afterAll(async () => {
    await app?.close();
  });

  it('fills the home page once, with sensible prices, and says it is a demo', async () => {
    expect(await addDemo(prisma, storage)).toBe(9);
    expect(await addDemo(prisma, storage)).toBe(0);
    const tasks = await nearby();
    expect(tasks).toHaveLength(6); // the finished ones aren't listed
    for (const { budgetAmount, currency } of tasks) {
      expect(budgetAmount).toBeGreaterThanOrEqual(currency === 'USD' ? 500 : 4000);
      expect(budgetAmount).toBeLessThanOrEqual(currency === 'USD' ? 5000 : 100_000);
    }
    const { body } = await get(`/tasks/${tasks[0].id}`);
    expect(body.description).toContain('Demo');
    expect(JSON.stringify(body)).toContain('(demo)');
    const people = await prisma.user.findMany({ where: { authSubject: { startsWith: 'demo:' } } });
    expect(people.every(({ name, emailUpdates }) => name.endsWith('(demo)') && !emailUpdates)).toBe(
      true,
    );
  });

  it('gives workers stars that people can see', async () => {
    await addDemo(prisma, storage);
    const dara = await prisma.user.findFirstOrThrow({ where: { authSubject: 'demo:dara' } });
    const { body } = await get(`/workers/${dara.id}`);
    expect(body).toMatchObject({ averageRating: 5, reviewCount: 2 });
  });

  it('shows pictures that open, and deletes their files afterwards', async () => {
    await addDemo(prisma, storage);
    const { body } = await get(`/tasks/${(await nearby())[0].id}`);
    const dara = await prisma.user.findFirstOrThrow({ where: { authSubject: 'demo:dara' } });
    const worker = await get(`/workers/${dara.id}`);
    const links = [body.photos[0].url, body.photos[0].smallUrl, worker.body.photoUrl] as string[];
    for (const link of links) {
      const picture = await fetch(link);
      expect(picture.status).toBe(200);
      expect(picture.headers.get('content-type')).toBe('image/jpeg');
    }
    await removeDemo(prisma, storage);
    for (const link of links) {
      expect((await fetch(link)).status).toBe(404);
    }
  });

  it('removes all of it, and nothing that belongs to real people', async () => {
    await addDemo(prisma, storage);
    const [demoTask] = await nearby();
    const category = await prisma.category.findFirstOrThrow();
    const realTask = await addTask(app, category.id, 'visitor');
    const offer = await request(app.getHttpServer())
      .post(`/tasks/${demoTask.id}/offers`)
      .set('x-test-user', 'visitor')
      .send({ amount: 900, currency: demoTask.currency, message: 'I can help' });
    expect(offer.status).toBe(201);

    expect(await removeDemo(prisma, storage)).toBe(8);
    expect((await nearby()).map(({ id }) => id)).toEqual([realTask]);
    expect(await prisma.user.findMany({ select: { name: true } })).toEqual([
      { name: 'Real visitor' },
    ]);
    expect(await prisma.offer.count()).toBe(0);
    expect(await prisma.review.count()).toBe(0);
  });

  it('refuses once the site is for real people', async () => {
    process.env.TEST_NOTICE = 'off';
    try {
      await expect(addDemo(prisma, storage)).rejects.toThrow('real people');
    } finally {
      delete process.env.TEST_NOTICE;
    }
    expect(await prisma.user.count()).toBe(1);
  });
});
