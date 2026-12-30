import { expect, it } from 'vitest';
import { databaseUrl } from './_db.js';

const env = { DATABASE_URL: 'postgres://real', DEV_DATABASE_URL: 'postgres://dev' };
it('solo producción usa la base real', () => {
  expect(databaseUrl({ ...env, VERCEL_ENV: 'production' })).toBe('postgres://real');
  for (const VERCEL_ENV of ['preview', 'development', undefined]) expect(databaseUrl({ ...env, VERCEL_ENV })).toBe('postgres://dev');
});
it('sin base de desarrollo no cae en la real', () =>
  expect(databaseUrl({ DATABASE_URL: env.DATABASE_URL, VERCEL_ENV: 'preview' })).toContain('base.invalid'));
