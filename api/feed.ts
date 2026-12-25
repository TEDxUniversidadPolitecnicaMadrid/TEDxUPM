// Feed en directo (WP-11), con el alcance del de HackSpain: publicaciones con imagen, reacciones, comentarios y menciones.
// vercel.json reescribe /api/feed/* a esta función. Leer exige sesión; publicar, además, nombre y la ventana del evento abierta.
//   GET /api/feed?before=<id> · POST /api/feed {text, mentions, image?} · DELETE /api/feed/<id>
//   POST /api/feed/<id>/react {emoji} · GET, POST /api/feed/<id>/comments · DELETE /api/feed/comments/<id>
//   GET /api/feed/images/<uuid> · GET /api/feed/people · PUT /api/feed/window {opensAt, closesAt} (admin)
import { REACTIONS, type Mention } from '../src/data/feed.js';
import { query } from './_db.js';
import { cleanText, imageOf, keepMentions } from './_feed.js';
import { currentUser, reply } from './auth.js';
import { visiblePeople } from './directory.js';
import { adminEmails, resolveRole, type Role } from './_roles.js';

const PAGE = 30;
// Topes para que las fotos no llenen la base, que es la misma del login y la puerta: por persona y día, y en total.
const IMAGES_PER_DAY = 20, MAX_TOTAL_BYTES = 200 * 1024 * 1024;
type User = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

const windowNow = async () => (await query<{ open: boolean; opensAt: string; closesAt: string }>(
  'select now() between opens_at and closes_at as open, opens_at as "opensAt", closes_at as "closesAt" from feed_window'))[0]
  ?? { open: false, opensAt: '', closesAt: '' };

// Quien pierde el acceso deja de salir en el feed, como en el directorio. $3: correos de ADMIN_EMAILS.
const ACTIVE = `(u.email = any($3::text[]) or exists (select 1 from invitations v where v.email = u.email and v.revoked_at is null))`;
const AUTHOR = `u.name as author, u.email, (select v.role from invitations v where v.email = u.email and v.revoked_at is null) as access`;
const admins = () => adminEmails(process.env.ADMIN_EMAILS);

// Pone el rol, deja el correo solo para un admin y quita las menciones de cuentas que ya no existen.
type Raw = { email: string; access: Role | null; mentions: Mention[] };
async function present<T extends Raw>(rows: T[], admin: boolean) {
  const ids = [...new Set(rows.flatMap(r => r.mentions.map(m => m.id)))];
  const alive = new Set(ids.length ? (await query<{ id: string }>('select id from "user" where id = any($1::text[])', [ids])).map(u => u.id) : []);
  return rows.map(({ email, access, ...row }) => ({ ...row, mentions: row.mentions.filter(m => alive.has(m.id)),
    role: resolveRole(email, process.env.ADMIN_EMAILS, access), ...(admin ? { email } : {}) }));
}

// ids en texto: son bigint. Solo cuenta quién reacciona; nunca se devuelve la lista.
const POSTS = `select p.id::text, ${AUTHOR}, p.text, p.mentions, p.created_at as "createdAt", (p.user_id = $1 or $2) as "canRemove",
  (select '/api/feed/images/' || i.id || '/' from post_images i where i.post_id = p.id) as image,
  (select count(*)::int from post_comments c join "user" u on u.id = c.user_id where c.post_id = p.id and ${ACTIVE}) as comments,
  coalesce((select json_agg(r order by r.count desc, r.emoji) from (select emoji, count(*)::int as count, bool_or(user_id = $1) as mine
    from post_reactions where post_id = p.id group by emoji) r), '[]') as reactions
  from posts p join "user" u on u.id = p.user_id where ${ACTIVE}`;

// Personas que se pueden mencionar: las del directorio, y solo si quien escribe también aparece en él (misma regla recíproca).
const mentionable = async (userId: string): Promise<Mention[]> => ((await visiblePeople(userId)) ?? []).map(({ id, name }) => ({ id, name }));

// Ritmo y tope de imágenes en una sola sentencia: la fila se bloquea, así que dos peticiones a la vez no se cuelan.
const allowed = async (userId: string, column: 'post_at' | 'comment_at', seconds: number, images = 0) => (await query(
  `insert into feed_usage as f (user_id, ${column}, images) values ($1, now(), $2)
  on conflict (user_id) do update set ${column} = now(), day = current_date, images = case when f.day = current_date then f.images else 0 end + $2
  where (f.${column} is null or f.${column} < now() - interval '${seconds} seconds')
    and ($2 = 0 or f.day <> current_date or f.images + $2 <= ${IMAGES_PER_DAY}) returning 1`, [userId, images])).length > 0;

async function route(request: Request, url: URL, path: string[], user: User): Promise<Response> {
  const { method } = request, admin = user.role === 'admin';
  const [a, b] = path, id = /^\d{1,18}$/.test(a ?? '') ? a : null;

  if (method === 'GET') {
    if (!a) {
      const before = url.searchParams.get('before');
      if (before && !/^\d{1,18}$/.test(before)) return reply(400);
      const [state, posts] = await Promise.all([windowNow(),
        query<Raw>(`${POSTS} and ($4::bigint is null or p.id < $4) order by p.id desc limit ${PAGE + 1}`, [user.id, admin, admins(), before])]);
      return reply(200, { posts: await present(posts.slice(0, PAGE), admin), more: posts.length > PAGE, ...state });
    }
    if (a === 'people') return reply(200, { people: await mentionable(user.id) });
    if (a === 'images' && /^[0-9a-f-]{36}$/.test(b ?? '')) {
      const [image] = await query<{ type: string; data: Buffer }>(`select i.type, i.data from post_images i join posts p on p.id = i.post_id
        join "user" u on u.id = p.user_id where i.id = $1 and ${ACTIVE.replace('$3', '$2')}`, [b, admins()]);
      return image ? new Response(new Uint8Array(image.data), { headers: { 'content-type': image.type, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' } }) : reply(404);
    }
    if (id && b === 'comments') {
      return reply(200, { comments: await present(await query<Raw>(`select * from (select c.id::text, ${AUTHOR}, c.text, c.mentions, c.created_at as "createdAt",
        (c.user_id = $1 or $2) as "canRemove", c.id as n from post_comments c join "user" u on u.id = c.user_id
        where c.post_id = $4 and ${ACTIVE} order by c.id desc limit 100) x order by n`, [user.id, admin, admins(), id]), admin) });
    }
    return reply(404);
  }

  if (method === 'DELETE') {
    const table = id && !b ? 'posts' : a === 'comments' && /^\d{1,18}$/.test(b ?? '') ? 'post_comments' : null;
    if (!table) return reply(404);
    const rows = await query(`delete from ${table} where id = $1 and (user_id = $2 or $3) returning id`, [id ?? b, user.id, admin]);
    console.log('feed.delete', { by: user.id, table, id: id ?? b, done: rows.length > 0 });
    return reply(rows.length ? 200 : 404);
  }

  // Imagen en base64 (≤ 2 MB) más el texto. Vercel corta en 4,5 MB.
  const raw = await request.text();
  if (raw.length > 3_000_000) return reply(413);
  let data: Record<string, unknown>;
  try { data = JSON.parse(raw); } catch { return reply(400); }
  if (!data || typeof data !== 'object') return reply(400);

  if (method === 'PUT' && a === 'window') {
    if (!admin) return reply(403);
    const opens = new Date(String(data.opensAt)), closes = new Date(String(data.closesAt));
    if (!(opens < closes)) return reply(400, { error: 'window' });
    await query(`insert into feed_window (opens_at, closes_at) values ($1, $2)
      on conflict (id) do update set opens_at = excluded.opens_at, closes_at = excluded.closes_at`, [opens.toISOString(), closes.toISOString()]);
    console.log('feed.window', { by: user.id });
    return reply(200, await windowNow());
  }
  if (method !== 'POST') return reply(405);
  if (!(await windowNow()).open) return reply(403, { error: 'closed' });
  if (!user.name.trim()) return reply(400, { error: 'name' });

  if (id && b === 'react') {
    if (!REACTIONS.includes(data.emoji as string)) return reply(400);
    // Quita la reacción si ya estaba; si no, la pone.
    await query(`with gone as (delete from post_reactions where post_id = $1 and user_id = $2 and emoji = $3 returning 1)
      insert into post_reactions (post_id, user_id, emoji) select id, $2, $3 from posts where id = $1 and not exists (select 1 from gone)
      on conflict do nothing`, [id, user.id, data.emoji]);
    return reply(200);
  }

  const text = cleanText(data.text);
  if (text === null) return reply(400, { error: 'text' });
  if (Array.isArray(data.mentions) && data.mentions.length > 50) return reply(400);
  const mentions = Array.isArray(data.mentions) && data.mentions.length ? keepMentions(text, data.mentions, await mentionable(user.id)) : [];

  if (id && b === 'comments') {
    if (!text) return reply(400, { error: 'text' });
    if (!(await query('select 1 from posts where id = $1', [id])).length) return reply(404);
    if (!await allowed(user.id, 'comment_at', 3)) return reply(429);
    const [row] = await query('insert into post_comments (post_id, user_id, text, mentions) select id, $2, $3, $4 from posts where id = $1 returning id', [id, user.id, text, JSON.stringify(mentions)]);
    return reply(row ? 200 : 404);
  }
  if (a) return reply(404);

  const image = data.image == null ? null : imageOf(data.image);
  if (data.image != null && !image) return reply(400, { error: 'image' });
  if (!text && !image) return reply(400, { error: 'text' });
  if (image) {
    // octet_length no lee las imágenes, solo su tamaño.
    const [{ total }] = await query<{ total: string }>('select coalesce(sum(octet_length(data)), 0) as total from post_images');
    if (Number(total) + image.length > MAX_TOTAL_BYTES) return reply(429, { error: 'images' });
  }
  if (!await allowed(user.id, 'post_at', 10, image ? 1 : 0)) {
    const [usage] = await query<{ images: number }>('select images from feed_usage where user_id = $1 and day = current_date', [user.id]);
    return reply(429, image && usage?.images >= IMAGES_PER_DAY ? { error: 'images' } : {});
  }
  const [row] = await query<{ id: string }>(`with p as (insert into posts (user_id, text, mentions) values ($1, $2, $3) returning id),
    i as (insert into post_images (post_id, type, data) select id, $4, $5 from p where $4::text is not null)
    select id::text from p`, [user.id, text, JSON.stringify(mentions), image ? 'image/jpeg' : null, image]);
  return reply(200, { post: (await present(await query<Raw>(`${POSTS} and p.id = $4`, [user.id, admin, admins(), row.id]), admin))[0] });
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    // Solo desde nuestras propias páginas, como /api/auth.
    if (!['GET', 'HEAD'].includes(request.method)) {
      const origin = request.headers.get('origin');
      if (!origin || !URL.canParse(origin) || new URL(origin).host !== url.host) return reply(403);
    }
    try {
      const user = await currentUser(request);
      if (!user) return reply(401);
      return await route(request, url, url.pathname.split('/').filter(Boolean).slice(2), user);
    } catch (e) {
      console.error('feed', e instanceof Error ? e.name : 'error'); // sin detalles: pueden llevar datos personales
      return reply(500);
    }
  },
};
