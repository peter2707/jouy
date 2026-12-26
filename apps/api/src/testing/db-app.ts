import { ExecutionContext, INestApplication, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import { AuthenticatedRequest, AuthGuard } from '../auth/auth.guard';
import { PrismaService } from '../database/prisma.service';

/** The whole API on the jouy_test database. A fake guard signs in as the x-test-user header. */
export async function startTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideGuard(AuthGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
        const subject = req.headers['x-test-user'];
        if (typeof subject !== 'string') {
          throw new UnauthorizedException();
        }
        req.user = { subject, email: `${subject}@example.test` };
        return true;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
}

export async function clearDatabase(prisma: PrismaService) {
  const [{ name }] = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  if (name !== 'jouy_test') {
    throw new Error(`Refusing to clear the ${name} database`);
  }
  await prisma.report.deleteMany();
  await prisma.block.deleteMany();
  await prisma.taskPhoto.deleteMany();
  await prisma.review.deleteMany();
  await prisma.message.deleteMany();
  await prisma.offer.deleteMany();
  await prisma.task.deleteMany();
  await prisma.workerProfile.deleteMany();
  await prisma.user.deleteMany();
  await prisma.category.deleteMany();
}

export const addUser = (prisma: PrismaService, authSubject: string, name: string) =>
  prisma.user.create({
    data: {
      authSubject,
      email: `${authSubject}@example.test`,
      name,
      role: 'both',
      language: 'km',
      country: 'KH',
    },
  });

export const addCategory = (prisma: PrismaService) =>
  prisma.category.create({
    data: { slug: 'cleaning', nameEn: 'Cleaning', nameKm: 'សម្អាត', nameZh: '清洁' },
  });

/** Posts a task as the given user and returns its id. */
export async function addTask(app: INestApplication, categoryId: string, user = 'poster') {
  const res = await request(app.getHttpServer()).post('/tasks').set('x-test-user', user).send({
    title: 'Clean my apartment',
    description: '',
    categoryId,
    budgetAmount: 1500,
    currency: 'USD',
    latitude: 11.5564,
    longitude: 104.9282,
    addressText: 'BKK1, Phnom Penh',
    address: '12 Street 278',
  });
  return res.body.id as string;
}
