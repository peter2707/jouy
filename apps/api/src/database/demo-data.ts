import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PhotoStorage } from '../photos/photo-storage.service';
import { filesOf } from '../photos/photos.service';
import type { PrismaService } from './prisma.service';

// Every demo person has this in their sign-in id, so they can all be found and removed. Nobody can
// sign in as them, because the sign-in service doesn't know them.
const MARK = 'demo:';
/** Drawn for Jouy, so no real person's face or photo is used. */
const PICTURES = join(__dirname, '../../demo');
const DAY = 24 * 60 * 60 * 1000;

interface Person {
  key: string;
  name: string;
  /** Only for workers. */
  work?: { skills: string[]; bio: string; at: [number, number]; km: number };
}

interface DemoTask {
  by: string;
  category: string;
  title: string;
  picture: string;
  text: string;
  budget: [number, 'USD' | 'KHR'];
  /** Longitude, latitude. */
  at: [number, number];
  area: string;
  daysAgo: number;
  dueInDays?: number;
  offers?: [worker: string, amount: number, message: string][];
  /** The first offer was accepted and the job is finished. Stars for the worker, then the poster. */
  done?: [[number, string], [number, string]];
}

const PEOPLE: Person[] = [
  { key: 'sreyneang', name: 'Sreyneang' },
  { key: 'vuthy', name: 'Vuthy' },
  { key: 'lina', name: 'Lina' },
  { key: 'chen', name: 'Chen Wei' },
  {
    key: 'dara',
    name: 'Dara',
    work: {
      skills: ['repairs', 'moving'],
      bio: 'ខ្ញុំជួសជុលទ្វារ ទឹក និងកង្ហារ ៨ ឆ្នាំមកហើយ។ ខ្ញុំយកឧបករណ៍មកខ្លួនឯង។',
      at: [104.92, 11.55],
      km: 10,
    },
  },
  {
    key: 'bopha',
    name: 'Bopha',
    work: {
      skills: ['cleaning'],
      bio: 'សម្អាតផ្ទះ និងការិយាល័យ។ ទំនេររៀងរាល់ព្រឹក។',
      at: [104.89, 11.57],
      km: 8,
    },
  },
  {
    key: 'rithy',
    name: 'Rithy',
    work: {
      skills: ['delivery', 'moving'],
      bio: 'I have a tuk-tuk and can carry boxes and small furniture.',
      at: [104.91, 11.58],
      km: 25,
    },
  },
  {
    key: 'sophea',
    name: 'Sophea',
    work: {
      skills: ['tutoring'],
      bio: 'បង្រៀនគណិតវិទ្យា និងភាសាអង់គ្លេស ថ្នាក់ទី ៤ ដល់ទី ៩។',
      at: [104.93, 11.56],
      km: 5,
    },
  },
];

const TASKS: DemoTask[] = [
  {
    by: 'sreyneang',
    category: 'cleaning',
    title: 'សម្អាតផ្ទះពីរបន្ទប់',
    picture: 'rooms',
    text: 'បន្ទប់គេង ២ ផ្ទះបាយ និងបន្ទប់ទឹក។ មានសម្ភារៈសម្អាតរួចហើយ។',
    budget: [1500, 'USD'],
    at: [104.9282, 11.5505],
    area: 'បឹងកេងកង១',
    daysAgo: 1,
    dueInDays: 4,
    offers: [['bopha', 1500, 'ខ្ញុំទំនេរព្រឹកសៅរ៍ ម៉ោង ៨។']],
  },
  {
    by: 'vuthy',
    category: 'repairs',
    title: 'ជួសជុលទ្វារឈើ',
    picture: 'door',
    text: 'ទ្វារបន្ទប់បិទមិនជិត ហើយសោរខូច។',
    budget: [1200, 'USD'],
    at: [104.8921, 11.5685],
    area: 'ទួលគោក',
    daysAgo: 0.3,
    dueInDays: 3,
    offers: [['dara', 1100, 'ខ្ញុំអាចមកថ្ងៃស្អែក ម៉ោង ៩ ព្រឹក ហើយយកឧបករណ៍មកជាមួយ។']],
  },
  {
    by: 'lina',
    category: 'moving',
    title: 'Move a bed and six boxes',
    picture: 'move',
    text: 'From the second floor to a house 3 km away. There is a lift.',
    budget: [2500, 'USD'],
    at: [104.9202, 11.5402],
    area: 'Toul Tom Poung',
    daysAgo: 2,
    dueInDays: 6,
    offers: [
      ['rithy', 2300, 'I have a tuk-tuk. Two trips are enough.'],
      ['dara', 2500, 'I can come with a friend on Sunday.'],
    ],
  },
  {
    by: 'sreyneang',
    category: 'delivery',
    title: 'ដឹកនំទៅចំការមន',
    picture: 'cakes',
    text: 'ប្រអប់ ៣។ សូមកុំឱ្យក្រឡាប់។',
    budget: [12000, 'KHR'],
    at: [104.9167, 11.5735],
    area: 'ផ្សារថ្មី',
    daysAgo: 0.1,
    dueInDays: 1,
  },
  {
    by: 'chen',
    category: 'tutoring',
    title: '给孩子辅导英语',
    picture: 'english',
    text: '四年级学生，每周两次，每次一小时。',
    budget: [800, 'USD'],
    at: [104.9345, 11.5561],
    area: 'Tonle Bassac',
    daysAgo: 3,
    dueInDays: 10,
    offers: [['sophea', 800, 'I teach grade 4 to 9 and am free on weekdays after 5.']],
  },
  {
    by: 'vuthy',
    category: 'tutoring',
    title: 'បង្រៀនគណិតវិទ្យាថ្នាក់ទី ៩',
    picture: 'maths',
    text: 'ត្រៀមប្រឡង។ ៣ ដងក្នុងមួយសប្ដាហ៍ នៅពេលល្ងាច។',
    budget: [30000, 'KHR'],
    at: [104.8755, 11.5562],
    area: 'សែនសុខ',
    daysAgo: 4,
    dueInDays: 14,
  },
  {
    by: 'lina',
    category: 'repairs',
    title: 'Fix a leaking kitchen tap',
    picture: 'tap',
    text: 'It drips all night. The tap is about five years old.',
    budget: [1000, 'USD'],
    at: [104.9251, 11.5622],
    area: 'Daun Penh',
    daysAgo: 9,
    offers: [['dara', 1000, 'I can fix this today.']],
    done: [
      [5, 'Came on time and fixed it in half an hour.'],
      [5, 'ប្រាប់ច្បាស់ ហើយបង់លុយភ្លាម។'],
    ],
  },
  {
    by: 'chen',
    category: 'cleaning',
    title: '搬家后打扫公寓',
    picture: 'flat',
    text: '一室一厅，需要擦窗户。',
    budget: [2000, 'USD'],
    at: [104.9301, 11.5455],
    area: 'BKK3',
    daysAgo: 12,
    offers: [['bopha', 1800, 'ខ្ញុំអាចធ្វើបានថ្ងៃសុក្រ។']],
    done: [
      [4, '打扫得很干净，只是晚到了一点。'],
      [5, 'ចិត្តល្អ និងងាយនិយាយគ្នា។'],
    ],
  },
  {
    by: 'sreyneang',
    category: 'moving',
    title: 'រើទូទឹកកកចុះពីជាន់ទី ៣',
    picture: 'fridge',
    text: 'គ្មានជណ្ដើរយន្តទេ។ ត្រូវការមនុស្ស ២ នាក់។',
    budget: [1500, 'USD'],
    at: [104.9088, 11.5601],
    area: '៧មករា',
    daysAgo: 15,
    offers: [['dara', 1500, 'ខ្ញុំមកជាមួយប្អូនខ្ញុំ។']],
    done: [
      [5, 'ធ្វើការបានល្អ និងប្រុងប្រយ័ត្ន។'],
      [4, 'ការងារធ្ងន់បន្តិច ប៉ុន្តែគាត់ជួយ។'],
    ],
  },
];

/** Adds made-up people and jobs, all marked as a demo. Returns how many jobs, or 0 if already there. */
export async function addDemo(prisma: PrismaService, storage: PhotoStorage): Promise<number> {
  if (process.env.TEST_NOTICE === 'off') {
    throw new Error('This site is for real people now (TEST_NOTICE is off), so no demo was added');
  }
  if (await prisma.user.count({ where: { authSubject: { startsWith: MARK } } })) {
    return 0;
  }
  const categories = new Map(
    (await prisma.category.findMany()).map(({ slug, id }) => [slug, id] as const),
  );
  const uploads: [path: string, picture: string][] = [];
  await prisma.$transaction(async (tx) => {
    const ids = new Map<string, string>();
    for (const { key, name, work } of PEOPLE) {
      const id = randomUUID();
      const photoPath = `people/${id}/${randomUUID()}.jpg`;
      uploads.push([photoPath, `person-${key}`]);
      await tx.user.create({
        data: {
          id,
          photoPath,
          authSubject: MARK + key,
          email: `demo-${key}@example.invalid`, // .invalid never receives email
          name: `${name} (demo)`,
          role: work ? 'worker' : 'poster',
          language: 'km',
          country: 'KH',
          emailUpdates: false,
          createdAt: new Date(Date.now() - 30 * DAY),
        },
      });
      ids.set(key, id);
      if (work) {
        const [longitude, latitude] = work.at;
        await tx.$executeRaw`
          INSERT INTO worker_profiles (user_id, skills, bio, service_location, service_radius_km)
          VALUES (${id}::uuid, ${work.skills}, ${work.bio},
                  ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography, ${work.km})`;
      }
    }

    for (const task of TASKS) {
      const posterId = ids.get(task.by)!;
      const at = (days: number) => new Date(Date.now() - Math.max(0, days) * DAY);
      const [amount, currency] = task.budget;
      const due = task.dueInDays ? new Date(Date.now() + task.dueInDays * DAY) : null;
      const [{ id: taskId }] = await tx.$queryRaw<{ id: string }[]>`
        INSERT INTO tasks (poster_id, category_id, title, description, budget_amount, currency,
                           location, address_text, address, due_date, status, created_at, updated_at)
        VALUES (${posterId}::uuid, ${categories.get(task.category)}::uuid, ${task.title},
                ${`${task.text}\n\n(ការងារគំរូ · Demo · 演示)`}, ${amount}, ${currency}::currency,
                ST_SetSRID(ST_MakePoint(${task.at[0]}, ${task.at[1]}), 4326)::geography,
                ${task.area}, 'Demo', ${due}::date,
                ${task.done ? 'completed' : 'open'}::task_status,
                ${at(task.daysAgo)}, ${at(task.daysAgo - 1)})
        RETURNING id`;

      const photoId = randomUUID();
      const blobPath = `${taskId}/${photoId}.jpg`;
      const [full, small] = filesOf(blobPath);
      uploads.push([full, `job-${task.picture}`], [small, `job-${task.picture}-small`]);
      await tx.taskPhoto.create({ data: { id: photoId, taskId, blobPath, hasSmall: true } });

      for (const [index, [worker, offered, message]] of (task.offers ?? []).entries()) {
        await tx.offer.create({
          data: {
            taskId,
            workerId: ids.get(worker)!,
            amount: offered,
            currency,
            message,
            status: task.done && index === 0 ? 'accepted' : 'pending',
            createdAt: at(task.daysAgo - 0.1),
          },
        });
      }
      if (task.done && task.offers) {
        const workerId = ids.get(task.offers[0][0])!;
        const [[workerStars, aboutWorker], [posterStars, aboutPoster]] = task.done;
        const createdAt = at(task.daysAgo - 2);
        await tx.review.createMany({
          data: [
            {
              taskId,
              reviewerId: posterId,
              revieweeId: workerId,
              rating: workerStars,
              comment: aboutWorker,
              createdAt,
            },
            {
              taskId,
              reviewerId: workerId,
              revieweeId: posterId,
              rating: posterStars,
              comment: aboutPoster,
              createdAt,
            },
          ],
        });
      }
    }
  });
  try {
    await Promise.all(uploads.map(([path, picture]) => upload(storage, path, picture)));
  } catch (error) {
    await removeDemo(prisma, storage); // all of it or nothing, so it can be tried again
    throw error;
  }
  return TASKS.length;
}

async function upload(storage: PhotoStorage, path: string, picture: string): Promise<void> {
  const response = await fetch(await storage.uploadUrl(path), {
    method: 'PUT',
    headers: { 'x-ms-blob-type': 'BlockBlob', 'Content-Type': 'image/jpeg' },
    body: await readFile(join(PICTURES, `${picture}.jpg`)),
  });
  if (!response.ok) {
    throw new Error(`Could not store the picture ${picture}: ${response.status}`);
  }
}

/** Removes every demo person and job, and anything real people did on them. Nothing else. */
export async function removeDemo(prisma: PrismaService, storage: PhotoStorage): Promise<number> {
  const people = await prisma.user.findMany({
    where: { authSubject: { startsWith: MARK } },
    select: { id: true, photoPath: true },
  });
  const ids = people.map(({ id }) => id);
  const onDemoTask = { task: { posterId: { in: ids } } };
  const photos = await prisma.taskPhoto.findMany({ where: onDemoTask });
  await prisma.$transaction([
    prisma.taskPhoto.deleteMany({ where: onDemoTask }),
    prisma.review.deleteMany({ where: onDemoTask }),
    prisma.message.deleteMany({ where: onDemoTask }),
    prisma.offer.deleteMany({ where: { OR: [onDemoTask, { workerId: { in: ids } }] } }),
    prisma.task.deleteMany({ where: { posterId: { in: ids } } }),
    prisma.report.deleteMany({ where: { personId: { in: ids } } }),
    prisma.block.deleteMany({ where: { blockedId: { in: ids } } }),
    prisma.workerProfile.deleteMany({ where: { userId: { in: ids } } }),
    prisma.user.deleteMany({ where: { id: { in: ids } } }),
  ]);
  await storage.deleteAll([
    ...people.flatMap(({ photoPath }) => photoPath ?? []),
    ...photos.flatMap(({ blobPath }) => filesOf(blobPath)),
  ]);
  return ids.length;
}
