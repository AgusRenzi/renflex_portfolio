import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../config/env.js';

// En Vercel cada función abre su propio pool: lo mantenemos chico
// y conectamos contra el pooler de Supabase (DATABASE_URL, puerto 6543).
const adapter = new PrismaPg({ connectionString: env.databaseUrl, max: env.dbPoolMax });

const globalForPrisma = globalThis;
export const prisma = globalForPrisma.__prisma ?? new PrismaClient({ adapter });
if (process.env.NODE_ENV !== 'production') globalForPrisma.__prisma = prisma;
