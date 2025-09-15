import path from 'node:path';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  typedSql: {
    path: path.join('prisma', 'sql'),
  },
});
