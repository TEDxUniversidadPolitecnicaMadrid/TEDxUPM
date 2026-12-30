// Directorio de participantes (WP-07). Contrato en src/data/directory.ts. Misma sesión, base y respuestas que /api/auth.
// vercel.json reescribe /api/directory/* a esta función. Nunca se devuelven ni se registran correos.
import type { RoleLabel } from '../src/data/directory.js';
import { query } from './_db.js';
import { currentUser, reply } from './auth.js';
import { clean, hasContact, profileError, roleLabelsFor } from './_directory.js';
import { resolveRole, type Role } from './_roles.js';

// Campos de la ficha con los nombres del contrato. Ninguno existe en "user" ni en invitations: no hace falta prefijo.
const FIELDS = 'school, affiliation, occupation, interests, company, bio, role_label as "roleLabel", talk_slug as "talkSlug"';

async function me(request: Request, user: { id: string; name: string; role: Role }) {
  if (request.method === 'GET') {
    const [profile] = await query(`select visible, ${FIELDS} from profiles where user_id = $1`, [user.id]);
    return reply(200, { profile: profile ?? null });
  }
  if (request.method === 'DELETE') {
    await query('delete from profiles where user_id = $1', [user.id]);
    return reply(200);
  }
  if (request.method !== 'PUT') return reply(405);
  const raw = await request.text();
  if (raw.length > 4096) return reply(413);
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return reply(400); }
  if (!data || typeof data !== 'object') return reply(400);
  const d = data as Record<string, unknown>;
  const error = profileError(d, user.role) ?? (d.visible === true && (!user.name.trim() || hasContact(user.name)) ? 'name' : null); // sin un nombre válido no se aparece
  if (error) return reply(400, { error });
  const rows = await query(`insert into profiles (user_id, visible, school, affiliation, occupation, interests, company, bio, role_label, talk_slug)
    values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    on conflict (user_id) do update set visible = excluded.visible, school = excluded.school, affiliation = excluded.affiliation,
      occupation = excluded.occupation, interests = excluded.interests, company = excluded.company, bio = excluded.bio,
      role_label = excluded.role_label, talk_slug = excluded.talk_slug, updated_at = now()
    returning visible, ${FIELDS}`,
  [user.id, d.visible, d.school, clean(d.affiliation), clean(d.occupation), d.interests, clean(d.company), clean(d.bio), clean(d.roleLabel), clean(d.talkSlug)])
    // 23505: otra ficha ya enlaza esa charla (índice único profiles_talk_slug_key).
    .catch((e: { code?: string }) => { if (e?.code === '23505') return null; throw e; });
  return rows ? reply(200, { profile: rows[0] }) : reply(400, { error: 'talkSlug' });
}

// Recíproco: solo ve el directorio quien aparece en él; si no aparece, null. Lo usan también las menciones del feed.
export async function visiblePeople(userId: string) {
  const [self] = await query<{ visible: boolean }>('select visible from profiles where user_id = $1', [userId]);
  if (!self?.visible) return null;
  // El rol se recalcula como en el login: quien ha perdido el acceso ya no puede entrar a retirarse, así que deja de aparecer.
  // El correo solo se lee para esa comprobación y se quita antes de responder.
  const rows = await query<{ id: string; name: string; email: string; access: Role | null; roleLabel: RoleLabel | null; talkSlug: string | null }>(
    `select u.email, i.role as access, u.id, u.name, ${FIELDS}
    from profiles p join "user" u on u.id = p.user_id left join invitations i on i.email = u.email and i.revoked_at is null
    where p.visible and btrim(u.name) <> '' order by u.name`);
  return rows.flatMap(({ email, access, ...person }) => {
    const role = resolveRole(email, process.env.ADMIN_EMAILS, access);
    // Si el rol cambió desde que guardó la ficha, no se muestra lo que ya no le corresponde.
    return role ? [{ ...person, roleLabel: person.roleLabel && roleLabelsFor(role).includes(person.roleLabel) ? person.roleLabel : null,
      talkSlug: role === 'speaker' ? person.talkSlug : null }] : [];
  });
}

async function list(userId: string) {
  const people = await visiblePeople(userId);
  return people ? reply(200, { me: userId, people }) : reply(403, { error: 'NOT_VISIBLE' }); // me: su propia ficha, que ya va en la lista
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    // Solo desde nuestras propias páginas, como /api/auth.
    if (!['GET', 'HEAD'].includes(request.method)) {
      const origin = request.headers.get('origin');
      if (!origin || !URL.canParse(origin) || new URL(origin).host !== url.host) return reply(403);
    }
    const path = url.pathname.replace(/\/+$/, '');
    try {
      if (path !== '/api/directory' && path !== '/api/directory/me') return reply(404);
      const user = await currentUser(request);
      if (!user) return reply(401);
      if (path === '/api/directory/me') return await me(request, user);
      return request.method === 'GET' ? await list(user.id) : reply(405);
    } catch (e) {
      console.error('directory', e instanceof Error ? e.name : 'error'); // sin detalles: pueden llevar datos personales
      return reply(500);
    }
  },
};
