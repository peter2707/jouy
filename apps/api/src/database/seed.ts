import '../load-env';
import { PrismaService } from './prisma.service';

const CATEGORIES = [
  { slug: 'cleaning', nameEn: 'Cleaning', nameKm: 'សម្អាត' },
  { slug: 'repairs', nameEn: 'Repairs', nameKm: 'ជួសជុល' },
  { slug: 'moving', nameEn: 'Moving', nameKm: 'រើផ្ទះ' },
  { slug: 'delivery', nameEn: 'Delivery', nameKm: 'ដឹកជញ្ជូន' },
  { slug: 'tutoring', nameEn: 'Tutoring', nameKm: 'បង្រៀនគួរ' },
];

// Safe to run again: existing categories are updated, not duplicated.
async function seed() {
  const prisma = new PrismaService();
  try {
    for (const category of CATEGORIES) {
      await prisma.category.upsert({
        where: { slug: category.slug },
        create: category,
        update: category,
      });
    }
    console.log(`Seeded ${CATEGORIES.length} categories`);
  } finally {
    await prisma.$disconnect();
  }
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
