// Pases y control de entrada (WP-06). vercel.json reescribe /api/passes/* a esta función.
//   GET  /api/passes/me            → { pass: { name, role, status, qr } | null }
//   POST /api/passes/scan   {code} → { result: checked_in | already_checked_in | revoked | not_found, person? }   (staff)
//   POST /api/passes/checkin {id}  → lo mismo, desde la búsqueda manual                                            (staff)
//   POST /api/passes/undo   {id, checkedInAt} → 200, o 409 si esa entrada ya no es la última                       (staff)
//   POST /api/passes/search {q}    → { people }                                                                    (staff)
//   POST /api/passes/send   {id?}  → envía un pase, o un lote de los no enviados                                   (admin)
//   GET  /api/passes/list.csv      → lista de respaldo                                                             (admin)
//   GET  /api/passes/badges        → { badges } para imprimir las acreditaciones (WP-08)                           (admin)
// Nunca se registran correos, nombres ni códigos en logs.
import { invitationOf } from './_access.js';
import { query } from './_db.js';
import { currentUser, readJson, reply } from './auth.js';
import { qrSvg, sendPass, statusOf, toCsv } from './_passes.js';
import { roleLabelsFor } from './_directory.js';
import type { Role } from './_roles.js';
import { SCHOOLS, type Badge, type RoleLabel, type School } from '../src/data/directory.js';

type Row = { id: string; email: string; name: string | null; role: Role; revoked_at: string | null; checked_in_at: string | null; checked_in_by: string | null };
const COLUMNS = 'id, email, name, role, revoked_at, checked_in_at, checked_in_by';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const TOKEN = /^[0-9a-f]{32}$/;
const ROLE_ES: Record<Role, string> = { attendee: 'Asistente', speaker: 'Ponente', staff: 'Organización', admin: 'Administración' };

// El staff ve lo justo del correo para distinguir a dos personas con el mismo nombre; el completo está en el CSV, solo para admin.
const mask = (email: string) => email.replace(/^(.{1,2}).*@/, '$1…@');
const publicRow = (r: Row, me: string) => ({ id: r.id, name: r.name, email: mask(r.email), role: r.role, status: statusOf(r), checkedInAt: r.checked_in_at, byMe: r.checked_in_by === me });

// Marcar la entrada es una sola sentencia condicionada: con dos escaneos a la vez, solo uno recibe checked_in.
async function checkIn(column: 'pass_token' | 'id', value: string, staffId: string) {
  const [hit] = await query<Row>(`update invitations set checked_in_at = now(), checked_in_by = $2
    where ${column} = $1 and revoked_at is null and checked_in_at is null returning ${COLUMNS}`, [value, staffId]);
  const row = hit ?? (await query<Row>(`select ${COLUMNS} from invitations where ${column} = $1`, [value]))[0];
  const result = hit ? 'checked_in' : !row ? 'not_found' : row.revoked_at ? 'revoked' : 'already_checked_in';
  console.log('pass.scan', { by: staffId, pass: row?.id ?? null, result });
  return reply(200, { result, person: row ? publicRow(row, staffId) : undefined });
}

// Sin mayúsculas ni tildes: en la puerta se teclea «jose» y tiene que salir «José».
const plain = (sql: string) => `translate(lower(${sql}), 'áàäâéèëêíìïîóòöôúùüûñç', 'aaaaeeeeiiiioooouuuunc')`;

const SEND_BATCH = 20;

async function route(request: Request, path: string): Promise<Response> {
  const user = await currentUser(request);
  if (!user) return reply(401);
  const get = request.method === 'GET';

  if (path === 'me') {
    if (!get) return reply(405);
    const mine = await invitationOf(user.email);
    if (!mine) return reply(200, { pass: null });
    const [row] = await query<Row & { pass_token: string }>(`select ${COLUMNS}, pass_token from invitations where id = $1`, [mine.id]);
    return reply(200, { pass: { name: row.name || user.name, role: row.role, status: statusOf(row), qr: await qrSvg(row.pass_token) } });
  }

  if (user.role !== 'staff' && user.role !== 'admin') return reply(403);

  if (path === 'list.csv') {
    if (user.role !== 'admin') return reply(403);
    if (!get) return reply(405);
    const rows = await query<Row>(`select ${COLUMNS} from invitations order by revoked_at is not null, ${plain('coalesce(name, email)')}`);
    const time = (v: string | null) => (v ? new Date(v).toLocaleString('es-ES', { timeZone: 'Europe/Madrid' }) : '');
    const estado = { valid: 'Sin usar', used: 'Ya ha entrado', revoked: 'ANULADO' };
    const csv = toCsv([['Nombre', 'Correo', 'Rol', 'Estado', 'Hora de entrada', 'Entrada a mano'], ...rows.map(r => [r.name, r.email, ROLE_ES[r.role], estado[statusOf(r)], time(r.checked_in_at), ''])]);
    console.log('pass.export', { by: user.id, rows: rows.length });
    return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': 'attachment; filename="asistentes.csv"' } });
  }

  if (path === 'badges') {
    if (user.role !== 'admin') return reply(403);
    if (!get) return reply(405);
    // La escuela y la etiqueta salen de la ficha solo si es visible: es lo que la persona ha aceptado enseñar.
    const rows = await query<{ id: string; name: string | null; role: Role; token: string; school: School | null; affiliation: string | null; label: RoleLabel | null }>(
      `select i.id, coalesce(nullif(btrim(i.name), ''), nullif(btrim(u.name), '')) as name, i.role, i.pass_token as token, p.school, p.affiliation, p.role_label as label
      from invitations i left join "user" u on u.email = i.email left join profiles p on p.user_id = u.id and p.visible
      where i.revoked_at is null order by ${plain('coalesce(i.name, u.name, i.email)')}`);
    const badges: Badge[] = await Promise.all(rows.map(async r => ({
      id: r.id, name: r.name ?? '', qr: await qrSvg(r.token, 0),
      school: r.school === 'other' ? r.affiliation ?? '' : r.school ? SCHOOLS[r.school].es : '',
      // En la credencial, el permiso manda: solo el staff puede elegir entre organización y voluntariado.
      label: r.role === 'attendee' || r.role === 'speaker' ? r.role : r.label === 'volunteer' && roleLabelsFor(r.role).includes(r.label) ? 'volunteer' : 'organizer',
    })));
    console.log('pass.badges', { by: user.id, rows: badges.length });
    return reply(200, { badges });
  }

  if (request.method !== 'POST') return reply(405);
  const data = await readJson(request);
  if (!data) return reply(400);

  if (path === 'scan') {
    // El móvil lee cualquier QR: lo que no tiene forma de pase no llega a la base.
    const code = typeof data.code === 'string' ? data.code.trim() : '';
    return TOKEN.test(code) ? checkIn('pass_token', code, user.id) : reply(200, { result: 'not_found' });
  }
  if (path === 'search') {
    const q = typeof data.q === 'string' ? data.q.trim().slice(0, 100) : '';
    if (q.length < 2) return reply(200, { people: [] });
    const rows = await query<Row>(`select ${COLUMNS} from invitations
      where strpos(${plain("coalesce(name, '') || ' ' || email")}, ${plain('$1')}) > 0
      order by revoked_at is not null, ${plain('coalesce(name, email)')} limit 20`, [q]);
    console.log('pass.search', { by: user.id, found: rows.length }); // nunca lo buscado
    return reply(200, { people: rows.map(r => publicRow(r, user.id)) });
  }
  if (path === 'send') {
    if (user.role !== 'admin') return reply(403);
    if (data.id !== undefined) return typeof data.id === 'string' && UUID.test(data.id) ? reply(200, { sent: await sendPass(data.id) === 'sent' ? 1 : 0, left: 0 }) : reply(400);
    // Por lotes y de uno en uno, por el límite de ritmo de Resend. La web repite mientras queden. Una dirección que falla no frena a las demás; un fallo general, sí.
    const pending = await query<{ id: string }>('select id from invitations where revoked_at is null and pass_sent_at is null order by pass_failed_at nulls first, created_at');
    let sent = 0;
    for (const { id } of pending.slice(0, SEND_BATCH)) {
      const result = await sendPass(id);
      if (result === 'stop') break;
      if (result === 'sent') sent++;
      await new Promise(resolve => setTimeout(resolve, 600));
    }
    return reply(200, { sent, left: pending.length - sent });
  }

  if (typeof data.id !== 'string' || !UUID.test(data.id)) return reply(400);
  if (path === 'checkin') return checkIn('id', data.id, user.id);
  if (path === 'undo') {
    // Solo la entrada que se está viendo: una pantalla antigua no borra otra posterior. En JSON la hora va en milisegundos.
    if (typeof data.checkedInAt !== 'string' || Number.isNaN(Date.parse(data.checkedInAt))) return reply(400);
    const undone = await query(`update invitations set checked_in_at = null, checked_in_by = null
      where id = $1 and date_trunc('milliseconds', checked_in_at) = $2::timestamptz returning id`, [data.id, data.checkedInAt]);
    console.log('pass.undo', { by: user.id, pass: data.id, done: undone.length > 0 });
    return reply(undone.length ? 200 : 409);
  }
  return reply(404);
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
      return await route(request, url.pathname.replace(/\/+$/, '').replace(/^\/api\/passes\/?/, ''));
    } catch (e) {
      console.error('passes', e instanceof Error ? e.name : 'error'); // sin detalles: pueden llevar datos personales
      return reply(500);
    }
  },
};
