// Acceso y cuenta: Better Auth (código de un solo uso por correo) + rutas propias /api/auth/me y /api/auth/invitations.
// vercel.json reescribe /api/auth/* a esta función. Variables: DATABASE_URL, BETTER_AUTH_SECRET, RESEND_API_KEY, SENDER_EMAIL, ADMIN_EMAILS.
// Nunca se registran correos ni nombres en logs.
import { betterAuth } from 'better-auth';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { Pool } from '@neondatabase/serverless';
import { Resend } from 'resend';
import { event } from '../src/data/event.js';
import { invitationError, isEmail, normalizeEmail, resolveRole, type Role } from './_roles.js';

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
    otpLength: 6,
    expiresIn: 600,
    allowedAttempts: 3,
    storeOTP: 'hashed',
    // La respuesta es la misma tenga o no acceso; solo se envía el correo a quien lo tiene.
    // ponytail: el envío se espera, así que tarda algo más para quien tiene acceso; usar waitUntil si eso importa.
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
const AUTH_PATHS = ['/api/auth/get-session', '/api/auth/sign-out', '/api/auth/email-otp/send-verification-otp', '/api/auth/sign-in/email-otp'];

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
    if (name === null || name.length > 100) return reply(400);
    await query('update "user" set name = $1, "updatedAt" = now() where id = $2', [name, user.id]);
    return reply(200, { ...user, name });
  }
  if (request.method === 'DELETE') {
    // Borrado de cuenta (RGPD): sesiones y cuentas caen en cascada; también su invitación, que guarda el correo.
    await query('delete from invitations where email = $1', [normalizeEmail(user.email)]);
    await query('delete from "user" where id = $1', [user.id]);
    return reply(200);
  }
  return reply(405);
}

async function invitations(request: Request) {
  const user = await currentUser(request);
  if (!user) return reply(401);
  if (user.role !== 'admin') return reply(403);
  if (request.method === 'GET') return reply(200, { invitations: await query('select email, role, name, created_at, revoked_at from invitations order by created_at desc') });
  const data = await readJson(request);
  if (!data) return reply(400);
  const input = { email: normalizeEmail(data.email), role: data.role, name: data.name === '' || data.name == null ? undefined : data.name };
  if (request.method === 'POST') {
    const error = invitationError(user.email, input, 'invite');
    if (error) return reply(400, { error });
    // Invitar de nuevo reactiva la invitación y cambia el rol.
    await query(`insert into invitations (email, role, name) values ($1, $2, $3)
      on conflict (email) do update set role = excluded.role, name = excluded.name, revoked_at = null, created_at = now()`,
    [input.email, input.role, typeof input.name === 'string' ? input.name.trim() : null]);
    return reply(200);
  }
  if (request.method === 'DELETE') {
    const error = invitationError(user.email, input, 'revoke');
    if (error) return reply(400, { error });
    await query('update invitations set revoked_at = now() where email = $1 and revoked_at is null', [input.email]);
    return reply(200);
  }
  return reply(405);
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
      // El router de Better Auth no admite barra final (vercel.json usa trailingSlash): se quita antes de pasarle la petición.
      if (AUTH_PATHS.includes(path)) return await auth.handler(path === url.pathname ? request : new Request(url.origin + path + url.search, {
        method: request.method, headers: request.headers, body: ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer(),
      }));
      return reply(404);
    } catch (e) {
      console.error('auth', e instanceof Error ? e.name : 'error'); // sin detalles: pueden llevar datos personales
      return reply(500);
    }
  },
};
