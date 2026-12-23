// Conexión a Neon. Solo producción usa la base real (DATABASE_URL); preview y local usan la de desarrollo (DEV_DATABASE_URL).
// Sin variable se apunta a un host inexistente: con connectionString vacío, el driver usaría las PG* de Vercel, que son las reales.
import { Pool } from '@neondatabase/serverless';

export const databaseUrl = (env: NodeJS.ProcessEnv = process.env) =>
  (env.VERCEL_ENV === 'production' ? env.DATABASE_URL : env.DEV_DATABASE_URL) || 'postgres://sin-configurar@base.invalid/nada';

// ponytail: un Pool global por instancia; si Neon se queda sin conexiones, cerrar el pool por petición o usar attachDatabasePool.
export const pool = new Pool({ connectionString: databaseUrl() });
export const query = async <T>(text: string, params: unknown[] = []) => (await pool.query(text, params)).rows as T[];
