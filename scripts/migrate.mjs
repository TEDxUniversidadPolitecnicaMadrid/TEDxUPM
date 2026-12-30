// Aplica db/schema.sql en la base que se indique (ver docs/superpowers/plans/2026-11-30-auth-cuenta-estado.md).
import { readFile } from 'node:fs/promises';
import { Pool } from '@neondatabase/serverless';

// Hay que decir en cuál: --dev (DEV_DATABASE_URL, la de las previews) o --prod (DATABASE_URL, la real).
const name = { '--dev': 'DEV_DATABASE_URL', '--prod': 'DATABASE_URL' }[process.argv[2]];
if (!name) throw new Error('Indica la base: npm run db:migrate -- --dev | --prod');
if (!process.env[name]) throw new Error(`Falta ${name}`);
const pool = new Pool({ connectionString: process.env[name] });
await pool.query(await readFile('db/schema.sql', 'utf8'));
await pool.end();
console.log('Esquema aplicado.');
