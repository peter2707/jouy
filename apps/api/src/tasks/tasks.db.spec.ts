import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../database/prisma.service';
import { addCategory, addTask, addUser, clearDatabase, startTestApp } from '../testing/db-app';

describe('Tasks API', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let good: Record<string, unknown>;

  const api = () => request(app.getHttpServer());
  const post = (changes: object = {}, user = 'poster') =>
    api()
      .post('/tasks')
      .set('x-test-user', user)
      .send({ ...good, ...changes });
  const search = async (query: object) => {
    const res = await api().get('/tasks').query(query);
    expect(res.status).toBe(200);
    return res.body as { id: string; title: string; distanceKm: number }[];
  };

  beforeAll(async () => {
    app = await startTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await clearDatabase(prisma);
    await addUser(prisma, 'poster', 'Test Poster');
    const cleaning = await addCategory(prisma);
    good = {
      title: 'Clean my apartment',
      description: 'Two bedrooms',
      categoryId: cleaning.id,
      budgetAmount: 1500,
      currency: 'USD',
      latitude: 11.5564,
      longitude: 104.9282,
      addressText: 'BKK1, Phnom Penh',
      address: '12 Street 278',
      dueDate: '2099-12-31',
    };
  });

  afterAll(() => app?.close());

  it('lists the categories for anyone', async () => {
    const res = await api().get('/categories');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      {
        id: good.categoryId,
        slug: 'cleaning',
        nameEn: 'Cleaning',
        nameKm: 'សម្អាត',
        nameZh: '清洁',
      },
    ]);
  });

  it('refuses posting without a token, and by someone not registered', async () => {
    expect((await api().post('/tasks').send(good)).status).toBe(401);
    expect((await post({}, 'stranger')).status).toBe(403);
    expect(await prisma.task.count()).toBe(0);
  });

  it('refuses a bad body and an unknown category', async () => {
    const bad = await post({ budgetAmount: -5 });
    expect(bad.status).toBe(400);
    expect(bad.body.errors[0].field).toBe('budgetAmount');
    const unknown = await post({ categoryId: '3f0e8c1e-7d7b-4c52-9a55-0d6f3a1c2b4d' });
    expect(unknown.status).toBe(400);
    expect(unknown.body.errors[0].field).toBe('categoryId');
  });

  it('saves a task that anyone can then open, without private details', async () => {
    const created = await post({ status: 'completed', posterId: 'someone-else' });
    expect(created.status).toBe(201);
    const res = await api().get(`/tasks/${created.body.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: created.body.id,
      title: 'Clean my apartment',
      description: 'Two bedrooms',
      budgetAmount: 1500,
      currency: 'USD',
      status: 'open',
      dueDate: '2099-12-31',
      createdAt: expect.stringMatching(/^\d{4}-.*Z$/),
      addressText: 'BKK1, Phnom Penh',
      approximateLocation: { latitude: 11.56, longitude: 104.93 },
      category: { slug: 'cleaning', nameEn: 'Cleaning', nameKm: 'សម្អាត', nameZh: '清洁' },
      photos: [],
      poster: { name: 'Test Poster' },
    });
  });

  describe('exact place', () => {
    let taskId: string;
    const place = (user: string) => api().get(`/tasks/${taskId}/place`).set('x-test-user', user);
    const setStatus = (status: 'assigned' | 'completed' | 'cancelled') =>
      prisma.task.update({ where: { id: taskId }, data: { status } });

    beforeEach(async () => {
      taskId = await addTask(app, good.categoryId as string);
      for (const [name, status] of [
        ['worker', 'accepted'],
        ['rival', 'declined'],
      ] as const) {
        const { id: workerId } = await addUser(prisma, name, `Test ${name}`);
        await prisma.offer.create({
          data: { taskId, workerId, amount: 1, currency: 'USD', message: 'x', status },
        });
      }
      await setStatus('assigned');
    });

    it('is shown to the poster and the accepted worker', async () => {
      for (const user of ['poster', 'worker']) {
        const res = await place(user);
        expect(res.status).toBe(200);
        expect(res.body).toEqual({
          address: '12 Street 278',
          latitude: 11.5564,
          longitude: 104.9282,
        });
      }
    });

    it('is hidden from everyone else', async () => {
      expect((await place('rival')).status).toBe(403);
      expect((await place('stranger')).status).toBe(403);
      expect((await api().get(`/tasks/${taskId}/place`)).status).toBe(401);
    });

    it('is hidden from a worker whose offer is still pending', async () => {
      await prisma.offer.updateMany({
        where: { taskId, status: 'accepted' },
        data: { status: 'pending' },
      });
      expect((await place('worker')).status).toBe(403);
    });

    it.each(['completed', 'cancelled'] as const)(
      'is hidden from the worker again once the task is %s',
      async (status) => {
        await setStatus(status);
        expect((await place('worker')).status).toBe(403);
        expect((await place('poster')).status).toBe(200);
      },
    );

    it('never appears in public answers', async () => {
      const task = await api().get(`/tasks/${taskId}`);
      const list = await api().get('/tasks').query({ lat: 11.5564, lng: 104.9282 });
      const offers = await api().get(`/tasks/${taskId}/offers`).set('x-test-user', 'poster');
      expect(JSON.stringify([task.body, list.body, offers.body])).not.toContain('Street 278');
    });
  });

  it('returns 404 for an unknown task and 400 for a malformed id', async () => {
    expect((await api().get('/tasks/3f0e8c1e-7d7b-4c52-9a55-0d6f3a1c2b4d')).status).toBe(404);
    expect((await api().get('/tasks/1')).status).toBe(400);
  });

  it('finds a task 5 km away in a 10 km search but not a 2 km one', async () => {
    await post();
    const fiveKmNorth = { lat: 11.5564 + 5 / 110.6, lng: 104.9282 };
    const found = await search({ ...fiveKmNorth, radiusKm: 10 });
    expect(found).toHaveLength(1);
    expect(found[0].distanceKm).toBe(5);
    expect(found[0]).not.toHaveProperty('addressText');
    expect(await search({ ...fiveKmNorth, radiusKm: 2 })).toEqual([]);
  });

  it('can search the whole country, and caps the radius there', async () => {
    await post();
    const farNorth = { lat: 14.6, lng: 107.6 };
    expect(await search({ ...farNorth, radiusKm: 50 })).toEqual([]);
    expect(await search({ ...farNorth, radiusKm: 1000 })).toHaveLength(1);
    const london = { lat: 51.5, lng: -0.12 };
    expect(await search({ ...london, radiusKm: 99999 })).toEqual([]);
  });

  it('finds words in the title, description and area, in any script', async () => {
    const here = { lat: 11.5564, lng: 104.9282 };
    await post({ title: 'Fix my door', description: '100% wood', addressText: 'Toul Kork' });
    await post({ title: 'សម្អាតផ្ទះពីរបន្ទប់', description: '' });
    const titles = async (q: string) => (await search({ ...here, q })).map((task) => task.title);
    expect(await titles('DOOR kork')).toEqual(['Fix my door']);
    expect(await titles('ផ្ទះ')).toEqual(['សម្អាតផ្ទះពីរបន្ទប់']);
    expect(await titles('100%')).toEqual(['Fix my door']);
    expect(await titles('door bkk1')).toEqual([]);
    expect(await titles("_'; DROP TABLE tasks; --")).toEqual([]);
    expect(await titles('  ')).toHaveLength(2);
    expect(await search({ ...here, q: 'door', category: 'moving' })).toEqual([]);
  });

  it('lists only open tasks, newest first, filtered by category', async () => {
    const here = { lat: 11.5564, lng: 104.9282 };
    await post({ title: 'First task' });
    await post({ title: 'Second task' });
    const cancelled = await post({ title: 'Cancelled task' });
    await prisma.task.update({
      where: { id: cancelled.body.id },
      data: { status: 'cancelled' },
    });
    expect((await search(here)).map((t) => t.title)).toEqual(['Second task', 'First task']);
    expect(await search({ ...here, category: 'cleaning' })).toHaveLength(2);
    expect(await search({ ...here, category: 'moving' })).toEqual([]);
  });

  it('returns at most 50 tasks', async () => {
    const [{ id }] = await prisma.user.findMany({ select: { id: true } });
    await prisma.$executeRaw`
      INSERT INTO tasks (poster_id, category_id, title, description, budget_amount, currency,
                         location, address_text)
      SELECT ${id}::uuid, ${good.categoryId}::uuid, 'Task ' || n, '', 100, 'USD',
             ST_SetSRID(ST_MakePoint(104.9282, 11.5564), 4326)::geography, 'Phnom Penh'
      FROM generate_series(1, 60) n`;
    expect(await search({ lat: 11.5564, lng: 104.9282 })).toHaveLength(50);
  });

  it('refuses a search without a location, and treats SQL as plain text', async () => {
    expect((await api().get('/tasks')).status).toBe(400);
    await post();
    const attack = "x' OR '1'='1";
    expect(await search({ lat: 11.5564, lng: 104.9282, category: attack })).toEqual([]);
    expect((await post({ title: "Fix'); DROP TABLE tasks;--" })).status).toBe(201);
    expect(await prisma.task.count()).toBe(2);
  });
});
