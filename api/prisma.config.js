import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Las migraciones usan la conexión directa (DIRECT_URL), no el pooler.
// Se lee con process.env (y no con env()) para que `prisma generate`
// funcione aunque la variable no exista, por ejemplo en el build de Vercel.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node prisma/seed.js',
  },
  datasource: {
    url: process.env.DIRECT_URL ?? '',
  },
});
