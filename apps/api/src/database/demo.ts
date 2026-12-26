import '../load-env';
import { addDemo, removeDemo } from './demo-data';
import { PhotoStorage } from '../photos/photo-storage.service';
import { PrismaService } from './prisma.service';

// node dist/database/demo.js add | remove
async function main() {
  const prisma = new PrismaService();
  const storage = new PhotoStorage();
  try {
    const action = process.argv[2];
    if (action === 'add') {
      const jobs = await addDemo(prisma, storage);
      console.log(jobs ? `Added ${jobs} demo jobs` : 'The demo is already there');
    } else if (action === 'remove') {
      console.log(`Removed ${await removeDemo(prisma, storage)} demo people and their jobs`);
    } else {
      throw new Error('Use: add or remove');
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
