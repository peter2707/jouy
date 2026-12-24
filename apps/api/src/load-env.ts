import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Loads apps/api/.env for local development. In Azure there is no such file, and the settings
// come from the container. Variables that are already set win over the file.
const envFile = resolve(__dirname, '../.env');

if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}
