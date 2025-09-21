import path from 'node:path';
import fs from 'node:fs';
import { config as loadEnv } from 'dotenv';
import { defineConfig } from 'prisma/config';

// Ensure Prisma CLI/process loads env vars from .env (or .env.local if present)
try {
  const root = process.cwd();
  const envLocalPath = path.join(root, '.env.local');
  const envPath = fs.existsSync(envLocalPath) ? envLocalPath : path.join(root, '.env');
  loadEnv({ path: envPath });
  // eslint-disable-next-line no-empty
} catch {}

export default defineConfig({
  typedSql: {
    path: path.join('prisma', 'sql'),
  },
});
