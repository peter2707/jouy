import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../database/prisma.service';
import { addCategory, addTask, addUser, clearDatabase, startTestApp } from '../testing/db-app';
import { MailService, type Mail } from './mail.service';
import { NewsMailer } from './news-mailer.service';

describe('Emails', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let taskId: string;
  let sent: Mail[];

  const as = (user: string, method: 'get' | 'post' | 'put' | 'patch', path: string, body = {}) =>
    request(app.getHttpServer())[method](path).set('x-test-user', user).send(body);
  /** Moves everything that has happened so far into the past. */
  const wait = (minutes: number) =>
    prisma.$transaction(
      [
        ['offers', 'created_at'],
        ['messages', 'created_at'],
        ['tasks', 'updated_at'],
        ['task_seen', 'seen_at'],
        ['task_emails', 'sent_at'],
      ].map(([table, column]) =>
        prisma.$executeRawUnsafe(
          `UPDATE ${table} SET ${column} = ${column} - interval '${minutes} minutes'`,
        ),
      ),
    );
  const check = async () => {
    sent.length = 0;
    await app.get(NewsMailer).sendDue();
    return sent.map(({ to, subject }) => `${to}: ${subject}`);
  };
  const offer = async () =>
    (
      await as('worker', 'post', `/tasks/${taskId}/offers`, {
        amount: 9,
        currency: 'USD',
        message: 'Secret offer text',
      })
    ).body.id as string;
  const accept = async () => as('poster', 'post', `/offers/${await offer()}/accept`);
  const say = async (user: string) =>
    (await as(user, 'post', `/tasks/${taskId}/messages`, { body: 'Secret text' })).body
      .createdAt as string;
  const see = (user: string, at: string | null) => as(user, 'put', `/tasks/${taskId}/seen`, { at });

  beforeAll(async () => {
    process.env.EMAIL_SECRET = 'only-for-this-test';
    process.env.SITE_URL = 'https://jouy.test/';
    app = await startTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    sent = [];
    jest.spyOn(app.get(MailService), 'send').mockImplementation(async (mail) => {
      sent.push(mail);
    });
    await clearDatabase(prisma);
    await addUser(prisma, 'poster', 'Test poster');
    await addUser(prisma, 'worker', 'Test worker');
    await prisma.user.updateMany({ data: { language: 'en' } });
    taskId = await addTask(app, (await addCategory(prisma)).id);
  });

  afterAll(async () => {
    delete process.env.EMAIL_SECRET;
    delete process.env.SITE_URL;
    await app?.close();
  });

  it('tells the poster about an offer after two minutes, once', async () => {
    await offer();
    expect(await check()).toEqual([]);
    await wait(3);
    expect(await check()).toEqual(['poster@example.test: You have a new offer · Jouy']);
    await wait(3);
    expect(await check()).toEqual([]);
  });

  it('says nothing about news they already saw in Jouy', async () => {
    await accept();
    await see('worker', null);
    const last = await say('poster');
    await see('worker', last);
    await wait(3);
    expect(await check()).toEqual([]);
  });

  it('tells the worker they were accepted, then about messages only after they looked', async () => {
    await accept();
    await say('poster');
    await wait(3);
    expect(await check()).toEqual(['worker@example.test: Your offer was accepted · Jouy']);
    await say('poster');
    await wait(3);
    expect(await check()).toEqual([]); // emailed already, and hasn't looked
    const seen = await say('poster');
    await see('worker', seen);
    await wait(3);
    expect(await check()).toEqual([]);
    await say('poster');
    await wait(3);
    expect(await check()).toEqual(['worker@example.test: You have a new message · Jouy']);
  });

  it('sends one email even if two copies of the API check together', async () => {
    await offer();
    await wait(3);
    const mailer = app.get(NewsMailer);
    await Promise.all([mailer.sendDue(), mailer.sendDue()]);
    expect(sent).toHaveLength(1);
  });

  it('never contains messages, and makes titles harmless', async () => {
    await prisma.task.update({ where: { id: taskId }, data: { title: 'Fix <b>$& door</b>' } });
    await accept();
    await say('poster');
    await wait(3);
    await check();
    expect(JSON.stringify(sent)).not.toMatch(/Secret|Street 278/);
    expect(sent[0].html).toContain('Fix &lt;b&gt;$&amp; door&lt;/b&gt;');
    expect(sent[0].text).toContain(`https://jouy.test/tasks/${taskId}#messages`);
  });

  it('uses the language each person chose', async () => {
    await as('poster', 'patch', '/me', { language: 'km' });
    await offer();
    await wait(3);
    expect((await check())[0]).toContain('អ្នកមានសំណើថ្មី');
  });

  it('can be stopped from the account page, or from the email without signing in', async () => {
    const stop = (body: object) => request(app.getHttpServer()).post('/unsubscribe').send(body);
    await offer();
    await wait(3);
    await check();
    const link = new URL(sent[0].unsubscribeUrl);
    const { person, signature } = Object.fromEntries(link.searchParams);
    const { id: other } = await prisma.user.findFirstOrThrow({ where: { name: 'Test worker' } });
    expect((await stop({ person: other, signature })).status).toBe(403);
    expect((await stop({ person, signature: 'x' })).status).toBe(403);
    expect((await stop({ person: 'x', signature })).status).toBe(400);
    expect((await stop({ person, signature })).status).toBe(204);
    expect((await as('poster', 'get', '/me')).body.emailUpdates).toBe(false);

    await prisma.taskEmail.deleteMany();
    expect(await check()).toEqual([]);
    await as('poster', 'patch', '/me', { emailUpdates: true });
    expect(await check()).toHaveLength(1);
  });
});
