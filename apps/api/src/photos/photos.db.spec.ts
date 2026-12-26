import type { INestApplication } from '@nestjs/common';
import { MAX_PHOTO_BYTES } from '@jouy/shared';
import request from 'supertest';
import { PrismaService } from '../database/prisma.service';
import { addCategory, addTask, addUser, clearDatabase, startTestApp } from '../testing/db-app';

const UNKNOWN = '3f0e8c1e-7d7b-4c52-9a55-0d6f3a1c2b4d';
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

// Runs against Azurite as well as PostgreSQL.
describe('Photos API', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let categoryId: string;
  let taskId: string;

  const post = (path: string, user: string, body: object = {}) =>
    request(app.getHttpServer())
      .post(`/tasks/${taskId}/photos${path}`)
      .set('x-test-user', user)
      .send(body);
  const remove = (photoId: string, user: string) =>
    request(app.getHttpServer())
      .delete(`/tasks/${taskId}/photos/${photoId}`)
      .set('x-test-user', user);
  const put = (url: string, body: Buffer, type = 'image/jpeg') =>
    fetch(url, {
      method: 'PUT',
      headers: { 'x-ms-blob-type': 'BlockBlob', 'Content-Type': type },
      body: new Uint8Array(body),
    });
  const upload = async (body = JPEG, type?: string) => {
    const { photoId, uploadUrl } = (await post('/upload-url', 'poster')).body;
    expect((await put(uploadUrl, body, type)).status).toBe(201);
    return photoId as string;
  };
  const shown = async () =>
    (await request(app.getHttpServer()).get(`/tasks/${taskId}`)).body.photos as {
      id: string;
      url: string;
    }[];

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
  });

  afterAll(() => app?.close());

  it('shows photos in the public list, oldest first, on the right task', async () => {
    await addTask(app, categoryId);
    const ids = [];
    for (let i = 0; i < 2; i++) {
      const photoId = await upload();
      await post('', 'poster', { photoId });
      ids.push(photoId);
    }
    const list = (
      await request(app.getHttpServer()).get('/tasks').query({ lat: 11.5564, lng: 104.9282 })
    ).body as { id: string; photos: { id: string }[] }[];
    const photos = Object.fromEntries(list.map((t) => [t.id, t.photos.map((p) => p.id)]));
    expect(photos[taskId]).toEqual(ids);
    expect(Object.values(photos)).toContainEqual([]);
  });

  it('uploads a photo that anyone can then view, always as an image', async () => {
    const photoId = await upload(JPEG, 'text/html');
    expect((await post('', 'poster', { photoId })).status).toBe(201);
    const photos = await shown();
    expect(photos.map((photo) => photo.id)).toEqual([photoId]);
    const file = await fetch(photos[0].url);
    expect(file.headers.get('content-type')).toBe('image/jpeg');
    expect(Buffer.from(await file.arrayBuffer())).toEqual(JPEG);
    expect((await post('', 'poster', { photoId })).status).toBe(409);
  });

  it('shows a small copy in lists, or the full photo when there is no good one', async () => {
    const add = async (small?: Buffer) => {
      const { photoId, uploadUrl, smallUploadUrl } = (await post('/upload-url', 'poster')).body;
      await put(uploadUrl, JPEG);
      if (small) {
        expect((await put(smallUploadUrl, small)).status).toBe(201);
      }
      const res = await post('', 'poster', { photoId });
      expect(res.status).toBe(201);
      return res.body as { id: string; url: string; smallUrl: string };
    };
    const small = Buffer.concat([JPEG, Buffer.from([9])]);
    const good = await add(small);
    expect(Buffer.from(await (await fetch(good.smallUrl)).arrayBuffer())).toEqual(small);
    for (const bad of [
      undefined,
      Buffer.from('<script>'),
      Buffer.concat([JPEG, Buffer.alloc(400_000)]),
    ]) {
      const photo = await add(bad);
      expect(photo.smallUrl).toBe(photo.url);
    }
    await remove(good.id, 'poster');
    expect((await fetch(good.smallUrl)).status).toBe(404);
  });

  it('gives links that only do their one job', async () => {
    const { photoId, uploadUrl } = (await post('/upload-url', 'poster')).body;
    expect((await fetch(uploadUrl)).status).toBe(403); // can't read
    expect((await put(uploadUrl, JPEG)).status).toBe(201);
    expect((await put(uploadUrl, JPEG)).ok).toBe(false); // can't replace
    await post('', 'poster', { photoId });
    const [{ url }] = await shown();
    expect((await put(url, JPEG)).status).toBe(403); // can't write
    expect((await fetch(url.split('?')[0])).ok).toBe(false); // private without a signature
  });

  it('refuses files that are not JPEGs, are too big, or were never uploaded', async () => {
    const html = await upload(Buffer.from('<script>alert(1)</script>'));
    expect((await post('', 'poster', { photoId: html })).status).toBe(400);
    const big = await upload(Buffer.concat([JPEG, Buffer.alloc(MAX_PHOTO_BYTES)]));
    expect((await post('', 'poster', { photoId: big })).status).toBe(400);
    expect((await post('', 'poster', { photoId: UNKNOWN })).status).toBe(400);
    expect((await post('', 'poster', { photoId: '../other' })).status).toBe(400);
    expect(await shown()).toEqual([]);
  });

  it("won't add a photo uploaded for a different task", async () => {
    const photoId = await upload();
    taskId = await addTask(app, categoryId);
    expect((await post('', 'poster', { photoId })).status).toBe(400);
  });

  it('allows five photos, even when more arrive together', async () => {
    const ids: string[] = [];
    for (let i = 0; i < 7; i++) {
      ids.push(await upload());
    }
    const results = await Promise.all(ids.map((photoId) => post('', 'poster', { photoId })));
    expect(results.filter((res) => res.status === 201)).toHaveLength(5);
    expect(results.filter((res) => res.status === 409)).toHaveLength(2);
    expect((await post('/upload-url', 'poster')).status).toBe(409);
  });

  it('lets only the poster change photos, and only while the task is open', async () => {
    const photoId = await upload();
    expect((await post('/upload-url', 'worker')).status).toBe(403);
    expect((await post('', 'worker', { photoId })).status).toBe(403);
    expect((await post('', 'poster', { photoId })).status).toBe(201);
    expect((await remove(photoId, 'worker')).status).toBe(403);
    const server = request(app.getHttpServer());
    expect((await server.post(`/tasks/${taskId}/photos/upload-url`)).status).toBe(401);
    expect((await server.post(`/tasks/${taskId}/photos`)).status).toBe(401);
    expect((await server.delete(`/tasks/${taskId}/photos/${photoId}`)).status).toBe(401);

    await prisma.task.update({ where: { id: taskId }, data: { status: 'assigned' } });
    expect((await post('/upload-url', 'poster')).status).toBe(409);
    expect((await remove(photoId, 'poster')).status).toBe(409);
    expect(await shown()).toHaveLength(1);
  });

  it('removes the photo and its file', async () => {
    const photoId = await upload();
    await post('', 'poster', { photoId });
    const [{ url }] = await shown();
    expect((await remove(photoId, 'poster')).status).toBe(204);
    expect((await remove(photoId, 'poster')).status).toBe(404);
    expect(await shown()).toEqual([]);
    expect((await fetch(url)).status).toBe(404);
  });
});
