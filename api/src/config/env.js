import 'dotenv/config';

const required = ['DATABASE_URL', 'JWT_SECRET'];
for (const key of required) {
  if (!process.env[key]) console.warn(`[env] Falta la variable ${key}`);
}

export const env = {
  databaseUrl: process.env.DATABASE_URL,
  // Firma las sesiones. Largo y aleatorio; si cambia, todos vuelven a iniciar sesión.
  jwtSecret: process.env.JWT_SECRET ?? '',
  // Orígenes permitidos (CORS), separados por coma
  frontUrls: (process.env.FRONT_URL ?? 'http://localhost:5173').split(',')
    .map((u) => u.trim().replace(/\/$/, ''))
    .filter(Boolean),
  port: Number(process.env.PORT ?? 3000),
  // Conexiones a la base por instancia. Local con `prisma dev`: 1 (acepta una sola a la vez)
  dbPoolMax: Number(process.env.DB_POOL_MAX ?? 3),
};
