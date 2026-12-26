import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../database/prisma.service';
import { addCategory, addTask, addUser, clearDatabase, startTestApp } from '../testing/db-app';

const good = {
  skills: ['cleaning'],
  bio: 'I have my own supplies',
  latitude: 11.55643,
  longitude: 104.92821,
  serviceRadiusKm: 10,
};

describe('Worker profiles API', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let categoryId: string;
  let workerId: string;
  let posterId: string;

  const save = (body: object = good, user = 'worker') =>
    request(app.getHttpServer()).put('/me/worker-profile').set('x-test-user', user).send(body);
  const get = (path: string, user: string) =>
    request(app.getHttpServer()).get(path).set('x-test-user', user);

  beforeAll(async () => {
    app = await startTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await clearDatabase(prisma);
    posterId = (await addUser(prisma, 'poster', 'Test poster')).id;
    workerId = (await addUser(prisma, 'worker', 'Test worker')).id;
    categoryId = (await addCategory(prisma)).id;
  });

  afterAll(() => app?.close());

  it('saves a profile, then replaces it', async () => {
    expect((await get('/me/worker-profile', 'worker')).status).toBe(404);
    expect((await save()).status).toBe(200);
    expect((await save({ ...good, bio: ' New ', serviceRadiusKm: 5 })).status).toBe(200);

    const { body } = await get('/me/worker-profile', 'worker');
    expect(body).toMatchObject({ skills: ['cleaning'], bio: 'New', serviceRadiusKm: 5 });
    expect(await prisma.workerProfile.count()).toBe(1);
  });

  it('keeps the work area only to about 1 km', async () => {
    await save();
    const { body } = await get('/me/worker-profile', 'worker');
    expect([body.latitude, body.longitude]).toEqual([11.56, 104.93]);
  });

  it('always saves to the person in the token', async () => {
    await save({ ...good, userId: posterId });
    expect((await get('/me/worker-profile', 'poster')).status).toBe(404);
    expect((await get('/me/worker-profile', 'worker')).status).toBe(200);
  });

  it('shows other people the profile without email or location', async () => {
    await save();
    const taskId = await addTask(app, categoryId);
    await prisma.review.create({
      data: { taskId, reviewerId: posterId, revieweeId: workerId, rating: 4, comment: 'Good' },
    });

    const res = await get(`/workers/${workerId}`, 'poster');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: workerId,
      name: 'Test worker',
      skills: [{ slug: 'cleaning', nameEn: 'Cleaning', nameKm: 'សម្អាត', nameZh: '清洁' }],
      bio: 'I have my own supplies',
      serviceRadiusKm: 10,
      photoUrl: null,
      averageRating: 4,
      reviewCount: 1,
    });
  });

  it('is only for signed-in, registered people', async () => {
    await save();
    const server = app.getHttpServer();
    expect((await request(server).get(`/workers/${workerId}`)).status).toBe(401);
    expect((await request(server).get('/me/worker-profile')).status).toBe(401);
    expect((await request(server).put('/me/worker-profile').send(good)).status).toBe(401);
    expect((await get(`/workers/${workerId}`, 'stranger')).status).toBe(403);
    expect((await save(good, 'stranger')).status).toBe(403);
  });

  it('is closed to someone who only posts tasks, and hidden until they work again', async () => {
    await save();
    const setRole = (role: 'poster' | 'worker') =>
      prisma.user.update({ where: { id: workerId }, data: { role } });
    await setRole('poster');
    expect((await get('/me/worker-profile', 'worker')).status).toBe(403);
    expect((await save({ ...good, bio: 'Changed' })).status).toBe(403);
    expect((await get(`/workers/${workerId}`, 'poster')).status).toBe(404);

    await setRole('worker');
    expect((await get('/me/worker-profile', 'worker')).body.bio).toBe(good.bio);
  });

  it('returns 404 for someone without a profile, and 400 for a malformed id', async () => {
    expect((await get(`/workers/${posterId}`, 'worker')).status).toBe(404);
    expect((await get('/workers/nope', 'worker')).status).toBe(400);
  });

  it.each([
    ['skills', { skills: [] }],
    ['skills', { skills: ['hacking'] }],
    ['bio', { bio: 'x'.repeat(501) }],
    ['latitude', { latitude: 48.85 }],
    ['longitude', { longitude: undefined }],
    ['serviceRadiusKm', { serviceRadiusKm: 51 }],
  ])('refuses a bad %s', async (field, change) => {
    const res = await save({ ...good, ...change });
    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe(field);
    expect(await prisma.workerProfile.count()).toBe(0);
  });

  it('counts a repeated skill once', async () => {
    const res = await save({ ...good, skills: ['cleaning', 'cleaning'] });
    expect(res.body.skills).toEqual(['cleaning']);
  });

  it('tells the poster which offers come with a profile', async () => {
    const taskId = await addTask(app, categoryId);
    await request(app.getHttpServer())
      .post(`/tasks/${taskId}/offers`)
      .set('x-test-user', 'worker')
      .send({ amount: 1000, currency: 'USD', message: 'I can help' });
    const worker = async () => (await get(`/tasks/${taskId}/offers`, 'poster')).body[0].worker;

    expect(await worker()).toMatchObject({ id: workerId, hasProfile: false });
    await save();
    expect(await worker()).toMatchObject({ id: workerId, hasProfile: true });
  });
});
