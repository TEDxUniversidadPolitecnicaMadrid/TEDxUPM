// Acceso y cuenta: Better Auth (código de un solo uso por correo) + rutas propias /api/auth/me y /api/auth/invitations.
// vercel.json reescribe /api/auth/* a esta función. Variables: DATABASE_URL, BETTER_AUTH_SECRET, RESEND_API_KEY, SENDER_EMAIL, ADMIN_EMAILS.
// Nunca se registran correos ni nombres en logs.
import { createHmac } from 'node:crypto';
import { betterAuth } from 'better-auth';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { Pool } from '@neondatabase/serverless';
import { Resend } from 'resend';
import { event } from '../src/data/event.js';
import { hasContact } from './_directory.js';
import { canManageRoles, invitationError, isEmail, normalizeEmail, resolveRole, type Role } from './_roles.js';

// ponytail: un Pool global por instancia; si Neon se queda sin conexiones, cerrar el pool por petición o usar attachDatabasePool.
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
export const query = async <T>(text: string, params: unknown[] = []) => (await pool.query(text, params)).rows as T[];

const invitationOf = async (email: string) =>
  (await query<{ role: Role; name: string | null }>('select role, name from invitations where email = $1 and revoked_at is null', [email]))[0] ?? null;
// Se calcula en cada petición: si alguien sale de ADMIN_EMAILS o se le revoca la invitación, pierde el acceso al momento.
const roleOf = async (email: string) => resolveRole(email, process.env.ADMIN_EMAILS, (await invitationOf(normalizeEmail(email)))?.role ?? null);

const text = {
  subject: `Tu código de acceso · Your access code · ${event.name}`,
  body: (otp: string) => `Tu código de acceso a ${event.name} es ${otp}. Caduca en 10 minutos.\nYour ${event.name} access code is ${otp}. It expires in 10 minutes.\n\nSi no lo has pedido, ignora este correo. If you did not ask for it, ignore this email.`,
};

export const auth = betterAuth({
  appName: event.name,
  database: pool,
  // El dominio público, las previews de Vercel y local. Las cookies son Secure cuando el protocolo es https.
  baseURL: {
    allowedHosts: [event.domain, `www.${event.domain}`, '*.vercel.app', 'localhost:*', '127.0.0.1:*'],
    protocol: process.env.VERCEL_ENV === 'production' || process.env.VERCEL_ENV === 'preview' ? 'https' : 'http',
  },
  // Límite de peticiones de la librería, guardado en la base para que valga entre instancias. Vercel fija x-real-ip.
  rateLimit: { enabled: true, storage: 'database' },
  // La tabla verification guarda el identificador (lleva el correo) con hash, no en claro. Better Auth busca por el mismo hash.
  verification: { storeIdentifier: 'hashed' },
  advanced: { ipAddress: { ipAddressHeaders: ['x-real-ip'] } },
  databaseHooks: {
    // Sin ADMIN_EMAILS ni invitación activa no se crea cuenta ni sesión. El nombre inicial sale de la invitación.
    user: { create: { before: async user => {
      const email = normalizeEmail(user.email), invitation = await invitationOf(email);
      if (!resolveRole(email, process.env.ADMIN_EMAILS, invitation?.role ?? null)) return false;
      return { data: { ...user, email, name: invitation?.name ?? '', image: null } };
    } } },
    session: { create: { before: async session => {
      const [user] = await query<{ email: string }>('select email from "user" where id = $1', [session.userId]);
      return !!user && !!(await roleOf(user.email));
    } } },
  },
  plugins: [emailOTP({
    otpLength: 8,
    expiresIn: 600,
    allowedAttempts: 3,
    storeOTP: 'hashed',
    // La respuesta es la misma tenga o no acceso; solo se envía el correo a quien lo tiene.
    // El envío se espera; el wrapper de abajo alarga la respuesta hasta un mínimo de OTP_RESPONSE_MS para que el tiempo no lo delate.
    async sendVerificationOTP({ email, otp, type }) {
      if (type !== 'sign-in' || !(await roleOf(email))) return;
      const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
        from: `${event.name} <${process.env.SENDER_EMAIL}>`, to: email, subject: text.subject, text: text.body(otp),
      });
      if (error) console.error('resend', error.name);
    },
  })],
});

// Las únicas rutas de Better Auth que se exponen; el resto (contraseñas, cambio de correo, borrado propio…) responde 404.
// La sesión se consulta con /api/auth/me (rol recalculado), no con get-session.
const SEND_OTP = '/api/auth/email-otp/send-verification-otp';
const AUTH_PATHS = ['/api/auth/sign-out', SEND_OTP, '/api/auth/sign-in/email-otp'];

// Además del límite por IP de Better Auth, como mucho OTP_PER_DAY códigos al día por correo con acceso (30 × 3 intentos
// sobre 10^8 combinaciones). Solo se cuentan correos con acceso, así que hay como mucho una fila por persona invitada.
// El correo se guarda como HMAC-SHA256 (nunca en claro). Una sola sentencia atómica: suma 1, o reinicia la ventana si ya pasó un día.
// ponytail: quien conozca el correo de alguien con acceso puede bloquearle un día con 31 peticiones (la respuesta no cambia,
// solo deja de llegar el código). Salida manual: `delete from otp_sends`. Si pasa, regla de Vercel Firewall en /api/auth/email-otp/*.
const OTP_PER_DAY = 30;
// Mínimo, no exacto: si Resend tarda más que esto, la diferencia vuelve a notarse.
const OTP_RESPONSE_MS = 1500;
const otpSendsToday = async (email: string) => (await query<{ count: number }>(
  `insert into otp_sends (email_hash) values ($1) on conflict (email_hash) do update set
    count = case when otp_sends.window_start < now() - interval '1 day' then 1 else otp_sends.count + 1 end,
    window_start = case when otp_sends.window_start < now() - interval '1 day' then now() else otp_sends.window_start end
  returning count`,
  [createHmac('sha256', process.env.BETTER_AUTH_SECRET ?? '').update(email).digest('hex')]))[0].count;

export const reply = (status: number, body: object = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const raw = await request.text();
  if (raw.length > 2048) return null;
  try { const data = JSON.parse(raw); return data && typeof data === 'object' ? data : null; } catch { return null; }
}

// Persona con sesión y su rol recalculado. Si ya no tiene acceso, se cierran sus sesiones.
export async function currentUser(request: Request) {
  const s = await auth.api.getSession({ headers: request.headers });
  if (!s) return null;
  const role = await roleOf(s.user.email);
  if (!role) { await query('delete from session where "userId" = $1', [s.user.id]); return null; }
  return { id: s.user.id, email: s.user.email, name: s.user.name, role };
}

async function me(request: Request) {
  const user = await currentUser(request);
  if (!user) return reply(401);
  if (request.method === 'GET') return reply(200, user);
  if (request.method === 'PATCH') {
    const data = await readJson(request), name = typeof data?.name === 'string' ? data.name.trim() : null;
    if (name === null || name.length > 100 || hasContact(name)) return reply(400);
    await query('update "user" set name = $1, "updatedAt" = now() where id = $2', [name, user.id]);
    return reply(200, { ...user, name });
  }
  if (request.method === 'DELETE') {
    // Borrado de cuenta (RGPD) en una sola sentencia: su invitación, que guarda el correo, y el usuario; sesiones y cuentas caen en cascada.
    await query('with i as (delete from invitations where email = $1) delete from "user" where id = $2', [normalizeEmail(user.email), user.id]);
    return reply(200);
  }
  return reply(405);
}

async function invitations(request: Request) {
  const user = await currentUser(request);
  if (!user) return reply(401);
  if (user.role !== 'admin') return reply(403);
  if (request.method === 'GET') return reply(200, { invitations: await query('select email, role, name, created_at, revoked_at from invitations order by created_at desc') });
  if (request.method !== 'POST' && request.method !== 'DELETE') return reply(405);
  const data = await readJson(request);
  if (!data) return reply(400);
  const input = { email: normalizeEmail(data.email), role: data.role, name: data.name === '' || data.name == null ? undefined : data.name };
  const action = request.method === 'POST' ? 'invite' : 'revoke';
  const error = invitationError(user.email, input, action, process.env.ADMIN_EMAILS);
  if (error) return reply(400, { error });
  // Rol actual de la persona destino (ADMIN_EMAILS cuenta como admin): tocar un admin o crear uno exige estar en ADMIN_EMAILS.
  const current = await roleOf(input.email);
  if (!canManageRoles(user.email, process.env.ADMIN_EMAILS, current, action === 'invite' ? input.role : null)) {
    console.log('invitation.denied', { action, by: user.id, role: current, newRole: action === 'invite' ? input.role : null });
    return reply(403, { error: 'ADMIN_ONLY' });
  }
  if (action === 'invite') {
    // Invitar de nuevo reactiva la invitación y cambia el rol.
    await query(`insert into invitations (email, role, name) values ($1, $2, $3)
      on conflict (email) do update set role = excluded.role, name = excluded.name, revoked_at = null, created_at = now()`,
    [input.email, input.role, typeof input.name === 'string' ? input.name.trim() : null]);
    console.log('invitation.invite', { by: user.id, role: current, newRole: input.role });
    return reply(200);
  }
  // Revocar y cerrar sus sesiones en la misma sentencia: pierde el acceso ya, no en su próxima visita a /me.
  const [target] = await query<{ id: string }>(`with r as (update invitations set revoked_at = now() where email = $1 and revoked_at is null),
    u as (select id from "user" where email = $1), s as (delete from session where "userId" in (select id from u))
    select id from u`, [input.email]);
  console.log('invitation.revoke', { by: user.id, user: target?.id ?? null, role: current });
  return reply(200);
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    // Solo desde nuestras propias páginas, como /api/subscribe (Better Auth además comprueba el origen con cookies).
    if (!['GET', 'HEAD'].includes(request.method)) {
      const origin = request.headers.get('origin');
      if (!origin || !URL.canParse(origin) || new URL(origin).host !== url.host) return reply(403);
    }
    const path = url.pathname.replace(/\/+$/, '');
    try {
      if (path === '/api/auth/me') return await me(request);
      if (path === '/api/auth/invitations') return await invitations(request);
      if (!AUTH_PATHS.includes(path)) return reply(404);
      // El router de Better Auth no admite barra final (vercel.json usa trailingSlash): se quita antes de pasarle la petición.
      const forward = async () => auth.handler(path === url.pathname ? request : new Request(url.origin + path + url.search, {
        method: request.method, headers: request.headers, body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer(),
      }));
      if (path !== SEND_OTP) return await forward();
      // Pedir código: tarda como mínimo OTP_RESPONSE_MS, haya envío o no, para que el tiempo no revele quién tiene acceso.
      const started = Date.now();
      try {
        // Se lee una copia del cuerpo. Solo inicio de sesión con un correo válido en JSON (≤ 2 KB): así el tope no se salta con
        // otro formato y la basura ni cuenta ni guarda nada.
        const data = await readJson(request.clone()), email = normalizeEmail(data?.email);
        if (data?.type !== 'sign-in' || !isEmail(email)) return reply(400);
        // Tope solo para correos con acceso: a los demás Better Auth les crea un código, pero user.create no les deja entrar.
        // Superado: misma respuesta de siempre, sin enviar nada. El conteo va antes del handler, que guarda el código antes de enviarlo.
        if (await roleOf(email) && await otpSendsToday(email) > OTP_PER_DAY) return reply(200, { success: true });
        return await forward();
      } finally {
        await new Promise(resolve => setTimeout(resolve, OTP_RESPONSE_MS - (Date.now() - started)));
      }
    } catch (e) {
      console.error('auth', e instanceof Error ? e.name : 'error'); // sin detalles: pueden llevar datos personales
      return reply(500);
    }
  },
};
