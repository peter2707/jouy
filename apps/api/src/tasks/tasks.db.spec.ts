import { ExecutionContext, INestApplication, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import { AuthenticatedRequest, AuthGuard } from '../auth/auth.guard';
import { PrismaService } from '../database/prisma.service';

// Runs against the real jouy_test database. A fake guard signs in as the x-test-user header.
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
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(AuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
          const subject = req.headers['x-test-user'];
          if (typeof subject !== 'string') {
            throw new UnauthorizedException();
          }
          req.user = { subject };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
    const [{ name }] = await prisma.$queryRaw<
      { name: string }[]
    >`SELECT current_database() AS name`;
    if (name !== 'jouy_test') {
      throw new Error(`Refusing to clear the ${name} database`);
    }
  });

  beforeEach(async () => {
    await prisma.task.deleteMany();
    await prisma.user.deleteMany();
    await prisma.category.deleteMany();
    await prisma.user.create({
      data: {
        authSubject: 'poster',
        email: 'poster@example.test',
        name: 'Test Poster',
        role: 'poster',
        language: 'km',
      },
    });
    const cleaning = await prisma.category.create({
      data: { slug: 'cleaning', nameEn: 'Cleaning', nameKm: 'សម្អាត' },
    });
    good = {
      title: 'Clean my apartment',
      description: 'Two bedrooms',
      categoryId: cleaning.id,
      budgetAmount: 1500,
      currency: 'USD',
      latitude: 11.5564,
      longitude: 104.9282,
      addressText: 'BKK1, Phnom Penh',
      dueDate: '2099-12-31',
    };
  });

  afterAll(() => app?.close());

  it('lists the categories for anyone', async () => {
    const res = await api().get('/categories');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { id: good.categoryId, slug: 'cleaning', nameEn: 'Cleaning', nameKm: 'សម្អាត' },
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
      category: { slug: 'cleaning', nameEn: 'Cleaning', nameKm: 'សម្អាត' },
      poster: { name: 'Test Poster' },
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

  it('caps the radius at 50 km', async () => {
    await post();
    expect(await search({ lat: 11.5564 + 60 / 110.6, lng: 104.9282, radiusKm: 500 })).toEqual([]);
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
