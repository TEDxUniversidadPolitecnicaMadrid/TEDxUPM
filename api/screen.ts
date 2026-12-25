// Pantallas de la sala (WP-14). Contrato en src/data/screen.ts. Misma sesión, base y respuestas que /api/auth.
//   GET /api/screen → { arrived, schools, posts }   (staff)
// Se proyecta delante de todo el mundo: totales, nunca nombres ni correos.
import type { ScreenData } from '../src/data/screen.js';
import { query } from './_db.js';
import { adminEmails } from './_roles.js';
import { currentUser, reply } from './auth.js';

async function screen(): Promise<ScreenData> {
  const [[{ arrived }], schools] = await Promise.all([
    query<{ arrived: number }>('select count(*)::int as arrived from invitations where checked_in_at is not null and revoked_at is null'),
    // Las mismas personas que salen en el directorio: ficha visible, con nombre y con acceso.
    query<ScreenData['schools'][number]>(`select p.school, count(*)::int as people from profiles p join "user" u on u.id = p.user_id
      where p.visible and btrim(u.name) <> ''
        and (u.email = any($1::text[]) or exists (select 1 from invitations i where i.email = u.email and i.revoked_at is null))
      group by p.school order by p.school`, [adminEmails(process.env.ADMIN_EMAILS)]),
  ]);
  // Pendiente (WP-14, Hammad): las publicaciones que el staff apruebe para la sala. Hasta que exista esa aprobación no sale ninguna.
  return { arrived, schools, posts: [] };
}

export default {
  async fetch(request: Request): Promise<Response> {
    try {
      const user = await currentUser(request);
      if (!user) return reply(401);
      if (user.role !== 'staff' && user.role !== 'admin') return reply(403);
      return request.method === 'GET' ? reply(200, await screen()) : reply(405);
    } catch (e) {
      console.error('screen', e instanceof Error ? e.name : 'error'); // sin detalles: pueden llevar datos personales
      return reply(500);
    }
  },
};
