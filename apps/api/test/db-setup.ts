import { execSync } from 'node:child_process';
import '../src/load-env';

// Points the tests at jouy_test on the same server, creating it and its tables if needed.
export default function setup() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to apps/api/.env.');
  }
  const url = new URL(process.env.DATABASE_URL);
  if (!['localhost', '127.0.0.1'].includes(url.hostname)) {
    throw new Error('Database tests only run against a local database.');
  }
  url.pathname = '/jouy_test';
  process.env.DATABASE_URL = url.toString();
  process.env.PHOTOS_CONNECTION_STRING = 'UseDevelopmentStorage=true'; // Azurite
  process.env.PHOTOS_CONTAINER = 'test-photos';
  execSync('pnpm exec prisma migrate deploy', { stdio: 'pipe' });
}

process.env.RATE_LIMITS = 'off'; // limits.db.spec.ts turns them on
