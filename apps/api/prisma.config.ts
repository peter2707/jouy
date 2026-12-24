import './src/load-env';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'pnpm db:seed' },
  // Empty when only generating the client (CI and Docker builds), which needs no database.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
