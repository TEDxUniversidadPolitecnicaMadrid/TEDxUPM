// Boletín con doble confirmación: alta (POST /api/subscribe), confirmación (/confirm) y baja (/unsubscribe).
// vercel.json reescribe /api/subscribe/* a esta función. Variables: DATABASE_URL, RESEND_API_KEY, SENDER_EMAIL, BETTER_AUTH_SECRET,
// VERCEL_ENV y VERCEL_URL (origen de los enlaces). Nunca se registran correos ni tokens en logs.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Pool } from '@neondatabase/serverless';
import { Resend } from 'resend';
import { event, href } from '../src/data/event.js';
import { isEmail, normalizeEmail } from './_roles.js';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
// Cambia esta versión cuando cambie el consentimiento mostrado en ComingSoon.tsx.
const CONSENT_VERSION = 'newsletter-v1';
const TOKEN_HEX = /^[a-f0-9]{64}$/;
const UNSUBSCRIBE_TOKEN = /^([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\.([a-f0-9]{64})$/;

const reply = (status: number) =>
  new Response('{}', { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export const confirmationToken = () => randomBytes(32).toString('hex');
export const confirmationHash = (token: string) => createHash('sha256').update(token).digest('hex');

const sameHash = (left: string, right: string) =>
  TOKEN_HEX.test(left) && TOKEN_HEX.test(right) && timingSafeEqual(Buffer.from(left, 'hex'), Buffer.from(right, 'hex'));

const unsubscribeHash = (id: string, secret: string) =>
  createHmac('sha256', secret).update(`newsletter-unsubscribe:${id}`).digest('hex');

export const unsubscribeToken = (id: string, secret: string) => `${id}.${unsubscribeHash(id, secret)}`;

export function verifyUnsubscribeToken(token: string, secret: string) {
  const match = UNSUBSCRIBE_TOKEN.exec(token);
  if (!match) return null;
  const [, id, hash] = match;
  return sameHash(hash, unsubscribeHash(id, secret)) ? id : null;
}

async function confirm(token: unknown) {
  if (typeof token !== 'string' || !TOKEN_HEX.test(token)) return reply(400);
  // Una sola sentencia: solo gana el primer POST con un token vigente.
  const result = await pool.query(`
    update subscribers set confirmed_at = now(), confirmation_token_hash = null, confirmation_expires_at = null
    where confirmation_token_hash = $1 and confirmed_at is null and confirmation_expires_at > now()
  `, [confirmationHash(token)]);
  return reply(result.rowCount ? 200 : 400);
}

async function unsubscribe(token: unknown) {
  if (typeof token !== 'string' || !UNSUBSCRIBE_TOKEN.test(token)) return reply(400);
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) return reply(503);
  const id = verifyUnsubscribeToken(token, secret);
  if (!id) return reply(400);
  await pool.query('delete from subscribers where unsubscribe_id = $1', [id]);
  return reply(200);
}

// Mínimo, no exacto (como en api/auth.ts): igual haya envío o no, para que el tiempo no delate si el correo ya estaba.
const RESPONSE_MS = 1500;
// ponytail: tope global de correos de confirmación por hora; protege la cuota de Resend que comparte el login. Superado, nadie
// recibe el enlace en esa hora (misma respuesta). Antes de main hace falta la regla de Vercel Firewall por IP (SECURITY_POLICY.md).
const CONFIRMATIONS_PER_HOUR = 50;

async function subscribe(data: { email?: unknown; consent?: unknown; website?: unknown }) {
  if (data.website) return reply(200); // trampa para bots
  const email = normalizeEmail(data.email);
  if (data.consent !== true || !isEmail(email)) return reply(400);
  const apiKey = process.env.RESEND_API_KEY, from = process.env.SENDER_EMAIL;
  if (!apiKey || !from) return reply(503);

  // Purga las altas sin confirmar caducadas hace más de 30 días (las anteriores a WP-17, sin caducidad, no se tocan) y cuenta los envíos de la última hora.
  const { rows: [sent] } = await pool.query<{ count: number }>(`
    with purge as (delete from subscribers where confirmed_at is null and confirmation_expires_at is not null
      and confirmation_expires_at < now() - interval '30 days')
    select count(*)::int as count from subscribers where confirmation_sent_at > now() - interval '1 hour'
  `);
  if (sent.count > CONFIRMATIONS_PER_HOUR) return reply(200);

  const token = confirmationToken();
  // Reservar el envío en una sola operación limita también las peticiones simultáneas.
  const result = await pool.query(`
    insert into subscribers (email, consented_at, consent_version, confirmation_token_hash, confirmation_expires_at, confirmation_sent_at)
    values ($1, now(), $2, $3, now() + interval '48 hours', now())
    on conflict (email) do update set
      consented_at = excluded.consented_at, consent_version = excluded.consent_version,
      confirmation_token_hash = excluded.confirmation_token_hash, confirmation_expires_at = excluded.confirmation_expires_at,
      confirmation_sent_at = excluded.confirmation_sent_at
    where subscribers.confirmed_at is null
      and (subscribers.confirmation_sent_at is null or subscribers.confirmation_sent_at <= now() - interval '24 hours')
  `, [email, CONSENT_VERSION, confirmationHash(token)]);
  if (result.rowCount) {
    // Token en el fragmento (#): no llega a servidores ni a logs de acceso.
    const host = process.env.VERCEL_ENV === 'production' ? event.domain : process.env.VERCEL_URL;
    const es = `https://${host}${href('es', 'boletin')}#t=${token}`;
    const en = `https://${host}${href('en', 'boletin')}#t=${token}`;
    try {
      const { error } = await new Resend(apiKey).emails.send({
        from: `${event.name} <${from}>`, to: email,
        subject: `Confirma tu alta · Confirm your subscription · ${event.name}`,
        text: `Confirma tu alta en el boletín de ${event.name}:\n${es}\nEl enlace caduca en 48 horas. Si no pediste el alta, ignora este correo.\n\nConfirm your subscription to the ${event.name} newsletter:\n${en}\nThe link expires in 48 hours. If you did not sign up, ignore this email.`,
      });
      if (error) console.error('newsletter: confirmation delivery failed');
    } catch { console.error('newsletter: confirmation delivery failed'); }
  }
  return reply(200);
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return reply(405);
    const url = new URL(request.url);
    const origin = request.headers.get('origin');
    if (!origin || !URL.canParse(origin) || new URL(origin).origin !== url.origin) return reply(403);

    const raw = await request.text();
    if (Buffer.byteLength(raw) > 2048) return reply(413);
    let data: { email?: unknown; consent?: unknown; website?: unknown; token?: unknown };
    try { data = JSON.parse(raw); } catch { return reply(400); }
    if (data === null || typeof data !== 'object' || Array.isArray(data)) return reply(400);

    const path = url.pathname.replace(/\/+$/, '');
    try {
      if (path === '/api/subscribe/confirm') return await confirm(data.token);
      if (path === '/api/subscribe/unsubscribe') return await unsubscribe(data.token);
      if (path === '/api/subscribe') {
        const started = Date.now();
        try { return await subscribe(data); } finally {
          await new Promise(resolve => setTimeout(resolve, RESPONSE_MS - (Date.now() - started)));
        }
      }
      return reply(404);
    } catch {
      console.error('newsletter: database operation failed');
      return reply(503);
    }
  },
};
