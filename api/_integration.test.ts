// Pruebas contra la base de desarrollo (nunca la real). Sin DEV_DATABASE_URL se saltan. Para ejecutarlas:
//   vercel env run -e preview -- npm test
import { createHmac, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const mails = vi.hoisted(() => [] as { to: string; html: string; attachments: { content: Buffer; contentId: string }[] }[]);
const fail = vi.hoisted(() => ({ to: '', name: '' }));
vi.mock('resend', () => ({ Resend: class { emails = { send: async (m: (typeof mails)[number]) => { if (m.to === fail.to) return { error: { name: fail.name } }; mails.push(m); return { error: null }; } }; } }));
vi.hoisted(() => {
  process.env.BETTER_AUTH_SECRET = 'secreto-solo-para-pruebas-0123456789abcdef';
  process.env.ADMIN_EMAILS = 'jefa@prueba.invalid';
  process.env.SENDER_EMAIL = 'pruebas@prueba.invalid';
  delete process.env.VERCEL_ENV; // nunca 'production': fuerza la base de desarrollo
});

const { query, pool } = await import('./_db.js');
const { grantPurchase, revokePurchase, invitationOf } = await import('./_access.js');
const api = { auth: (await import('./auth.js')).default, directory: (await import('./directory.js')).default, passes: (await import('./passes.js')).default, feed: (await import('./feed.js')).default, screen: (await import('./screen.js')).default };

const HOST = 'http://localhost:5173';
const cookies: Record<string, string> = {}, ids: Record<string, string> = {};
const mail = (who: string) => `${who}@prueba.invalid`;

async function call(who: string | null, method: string, path: string, body?: object) {
  const res = await api[path.split('/')[2] as keyof typeof api].fetch(new Request(HOST + path, {
    method, headers: { host: 'localhost:5173', origin: HOST, 'content-type': 'application/json', ...(who ? { cookie: cookies[who] } : {}) }, body: body && JSON.stringify(body),
  }));
  const text = await res.text();
  return { status: res.status, headers: res.headers, text, json: res.headers.get('content-type')?.includes('json') ? JSON.parse(text) : null };
}
async function signIn(who: string, name = who) {
  const id = randomUUID(), token = randomUUID();
  await query('insert into "user" (id, name, email, "emailVerified") values ($1, $2, $3, true)', [id, name, mail(who)]);
  await query(`insert into session (id, "expiresAt", token, "updatedAt", "userId") values ($1, now() + interval '1 hour', $2, now(), $3)`, [randomUUID(), token, id]);
  const signature = createHmac('sha256', process.env.BETTER_AUTH_SECRET!).update(token).digest('base64');
  cookies[who] = `better-auth.session_token=${encodeURIComponent(`${token}.${signature}`)}`;
  ids[who] = id;
}
const wipe = async () => { await query(`delete from "user" where email like '%@prueba.invalid'`); await query(`delete from invitations where email like '%@prueba.invalid'`); await query(`delete from purchases where reference like 'prueba-%'`); };
const invite = (who: string, role: string, name?: string) => call('jefa', 'POST', '/api/auth/invitations', { email: mail(who), role, name });
const token = async (who: string) => (await query<{ pass_token: string }>('select pass_token from invitations where email = $1', [mail(who)]))[0].pass_token;
const profile = { visible: true, school: 'etsii', affiliation: null, occupation: 'Estudiante', interests: ['ai'], company: null, bio: null, roleLabel: null, talkSlug: null };
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 9, 8, 0, 1, 0, 1, 0, 0, 0xff, 0xda, 0, 3, 1, 9, 9, 0xff, 0xd9]).toString('base64'); // lo mínimo que acepta imageOf

describe.skipIf(!process.env.DEV_DATABASE_URL)('contra la base de desarrollo', { timeout: 30_000 }, () => {
  let feedWindow: { opens_at: string; closes_at: string };
  beforeAll(async () => {
    await wipe();
    [feedWindow] = await query('select opens_at, closes_at from feed_window');
    await signIn('jefa');
    await invite('puerta', 'staff', 'Puerta'); await signIn('puerta');
    await invite('jose', 'attendee', 'José Núñez'); await signIn('jose', 'José Núñez');
  }, 30_000);
  afterAll(async () => {
    await wipe();
    if (feedWindow) await query('update feed_window set opens_at = $1, closes_at = $2', [feedWindow.opens_at, feedWindow.closes_at]);
    await pool.end();
  });

  it('invitar envía el pase con el QR, una sola vez', async () => {
    const sent = mails.filter(m => m.to === mail('jose'));
    expect(sent).toHaveLength(1);
    expect(sent[0].attachments[0].contentId).toBe('pase');
    expect(sent[0].html).toContain('cid:pase');
    expect((await invite('jose', 'attendee', 'José Núñez')).json).toEqual({ emailed: true });
    expect(mails.filter(m => m.to === mail('jose'))).toHaveLength(1);
  });

  it('el QR del correo contiene el código del pase', async () => {
    const { default: jsQR } = await import('jsqr');
    const { create } = await import('qrcode');
    // Se pinta la misma matriz que genera la librería y se lee con el lector del escáner.
    const { modules } = create(await token('jose'), {}), scale = 4, side = (modules.size + 8) * scale;
    const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const mx = Math.floor(x / scale) - 4, my = Math.floor(y / scale) - 4;
      if (mx >= 0 && my >= 0 && mx < modules.size && my < modules.size && modules.get(my, mx)) pixels.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3);
    }
    expect(jsQR(pixels, side, side)?.data).toBe(await token('jose'));
  });

  it('solo el staff escanea, y solo un admin exporta y envía', async () => {
    expect((await call(null, 'POST', '/api/passes/scan', { code: 'x' })).status).toBe(401);
    for (const path of ['scan', 'checkin', 'undo', 'search', 'send']) expect((await call('jose', 'POST', `/api/passes/${path}`, {})).status).toBe(403);
    expect((await call('jose', 'GET', '/api/passes/list.csv')).status).toBe(403);
    expect((await call('puerta', 'GET', '/api/passes/list.csv')).status).toBe(403);
    expect((await call('puerta', 'POST', '/api/passes/send', {})).status).toBe(403);
  });

  it('un pase vale una vez, también con dos escaneos a la vez; deshacer lo devuelve', async () => {
    const code = await token('jose'), scan = () => call('puerta', 'POST', '/api/passes/scan', { code });
    const results = (await Promise.all([scan(), scan(), scan(), scan()])).map(r => r.json.result);
    expect(results.filter(r => r === 'checked_in')).toHaveLength(1);
    expect(results.filter(r => r === 'already_checked_in')).toHaveLength(3);
    const again = (await scan()).json;
    expect(again).toMatchObject({ result: 'already_checked_in', person: { name: 'José Núñez', status: 'used', byMe: true } });
    expect(again.person.checkedInAt).toBeTruthy();
    expect(JSON.stringify(again)).not.toContain(code);
    const { id, checkedInAt } = again.person, undo = (at: string) => call('puerta', 'POST', '/api/passes/undo', { id, checkedInAt: at });
    expect((await undo(checkedInAt)).status).toBe(200);
    const next = (await call('puerta', 'POST', '/api/passes/checkin', { id })).json;
    expect(next.result).toBe('checked_in');
    expect((await undo(checkedInAt)).status).toBe(409); // pantalla antigua: no toca la entrada nueva
    expect((await scan()).json.result).toBe('already_checked_in');
    expect((await undo(next.person.checkedInAt)).status).toBe(200);
  });

  it('la pantalla de la sala: solo staff, y totales sin nombres', async () => {
    expect((await call(null, 'GET', '/api/screen')).status).toBe(401);
    expect((await call('jose', 'GET', '/api/screen')).status).toBe(403);
    expect((await call('puerta', 'POST', '/api/screen', {})).status).toBe(405);
    const see = async () => { const { json, text } = await call('puerta', 'GET', '/api/screen'); return { text, arrived: json.arrived, etsii: json.schools.find((s: { school: string }) => s.school === 'etsii')?.people ?? 0 }; };
    const before = await see(), code = await token('jose');
    const { person } = (await call('puerta', 'POST', '/api/passes/scan', { code })).json;
    await call('jose', 'PUT', '/api/directory/me', profile);
    const after = await see();
    expect(after).toMatchObject({ arrived: before.arrived + 1, etsii: before.etsii + 1 });
    expect(after.text).not.toMatch(/José|prueba\.invalid/);
    await call('jose', 'PUT', '/api/directory/me', { ...profile, visible: false }); // quien se oculta deja de contar
    expect((await see()).etsii).toBe(before.etsii);
    await call('jose', 'DELETE', '/api/directory/me');
    await call('puerta', 'POST', '/api/passes/undo', { id: person.id, checkedInAt: person.checkedInAt });
    expect((await see()).arrived).toBe(before.arrived);
  });

  it('códigos ajenos o inventados no pasan', async () => {
    for (const code of ['https://ejemplo.es', '0'.repeat(32), "' or 1=1 --", 42]) expect((await call('puerta', 'POST', '/api/passes/scan', { code })).json).toEqual({ result: 'not_found' });
  });

  it('un pase revocado avisa; al reactivarlo, el QR viejo deja de valer', async () => {
    await invite('ana', 'attendee', 'Ana');
    const old = await token('ana');
    await call('jefa', 'DELETE', '/api/auth/invitations', { email: mail('ana') });
    expect((await call('puerta', 'POST', '/api/passes/scan', { code: old })).json).toMatchObject({ result: 'revoked', person: { name: 'Ana' } });
    await invite('ana', 'attendee', 'Ana');
    expect((await call('puerta', 'POST', '/api/passes/scan', { code: old })).json.result).toBe('not_found');
    expect((await call('puerta', 'POST', '/api/passes/scan', { code: await token('ana') })).json.result).toBe('checked_in');
  });

  it('la búsqueda manual ignora tildes y mayúsculas y no interpreta comodines', async () => {
    const search = async (q: string) => (await call('puerta', 'POST', '/api/passes/search', { q })).json.people.map((p: { name: string }) => p.name);
    expect(await search('JOSE nun')).toContain('José Núñez');
    expect(await search('jose@prueba')).toContain('José Núñez');
    expect((await call('puerta', 'POST', '/api/passes/search', { q: 'jose' })).text).not.toContain('jose@');
    expect(await search('%%')).toEqual([]);
    expect(await search('j')).toEqual([]);
  });

  it('el CSV lleva a todo el mundo y no ejecuta fórmulas', async () => {
    await invite('formula', 'attendee', '=1+1');
    const { text, headers } = await call('jefa', 'GET', '/api/passes/list.csv');
    expect(headers.get('content-disposition')).toContain('asistentes.csv');
    expect(text).toContain('"José Núñez";"jose@prueba.invalid";"Asistente";"Sin usar"');
    expect(text).toContain(`"'=1+1"`);
    expect(text).not.toContain(await token('jose'));
  });

  it('una compra da acceso de asistente, es repetible y no rebaja a un ponente', async () => {
    const buy = () => grantPurchase(mail('compra'), 'Compradora', 'prueba-1');
    expect((await Promise.all([buy(), buy()])).map(r => r.result).sort()).toEqual(['duplicate', 'granted']);
    await invite('ponente', 'speaker', 'Ponente');
    expect(await grantPurchase(mail('ponente'), null, 'prueba-2')).toEqual({ result: 'already' });
    expect((await invitationOf(mail('ponente')))?.role).toBe('speaker');
    await signIn('compra', 'Compradora');
    expect((await call('compra', 'GET', '/api/passes/me')).json.pass).toMatchObject({ role: 'attendee', status: 'valid' });
  });

  it('quien compra entra al directorio solo si activa su ficha', async () => {
    expect((await call('compra', 'GET', '/api/directory')).json).toEqual({ error: 'NOT_VISIBLE' });
    expect((await call('compra', 'PUT', '/api/directory/me', { ...profile, visible: false })).status).toBe(200);
    expect((await call('compra', 'GET', '/api/directory')).status).toBe(403);
    expect((await call('compra', 'PUT', '/api/directory/me', profile)).status).toBe(200);
    const { people } = (await call('compra', 'GET', '/api/directory')).json;
    expect(people.map((p: { name: string }) => p.name)).toContain('Compradora');
    expect(JSON.stringify(people)).not.toContain('@');
  });

  it('una devolución anula pase, sesión y ficha, y el mismo aviso no lo reactiva', async () => {
    const code = await token('compra');
    await call('jose', 'PUT', '/api/directory/me', profile);
    await revokePurchase('prueba-1');
    expect((await call('compra', 'GET', '/api/passes/me')).status).toBe(401);
    expect((await call('puerta', 'POST', '/api/passes/scan', { code })).json.result).toBe('revoked');
    expect((await call('jose', 'GET', '/api/directory')).json.people.map((p: { name: string }) => p.name)).not.toContain('Compradora');
    expect((await grantPurchase(mail('compra'), 'Compradora', 'prueba-1')).result).toBe('duplicate');
    expect((await grantPurchase(mail('compra'), 'Compradora', 'prueba-3')).result).toBe('granted');
    await revokePurchase('prueba-1'); // devolución repetida de la primera: la segunda sigue valiendo
    expect(await invitationOf(mail('compra'))).toBeTruthy();
  });

  it('una devolución que llega antes que el cobro no da acceso, y comprar no salta una expulsión', async () => {
    await revokePurchase('prueba-4');
    expect((await grantPurchase(mail('antes'), 'Antes', 'prueba-4')).result).toBe('refunded');
    expect(await invitationOf(mail('antes'))).toBeNull();
    await invite('echada', 'attendee', 'Echada');
    await call('jefa', 'DELETE', '/api/auth/invitations', { email: mail('echada') });
    expect((await grantPurchase(mail('echada'), 'Echada', 'prueba-5')).result).toBe('blocked');
    expect(await invitationOf(mail('echada'))).toBeNull();
  });

  it('volver a invitar a quien compró no evita la devolución, y los avisos simultáneos no se bloquean', async () => {
    expect((await grantPurchase(' Nombre@Prueba.invalid ', 'x'.repeat(150), 'prueba-6')).result).toBe('granted');
    await invite('nombre', 'attendee', 'Con Nombre');
    await revokePurchase('prueba-6');
    expect(await invitationOf(mail('nombre'))).toBeNull();
    await Promise.all(Array.from({ length: 5 }, (_, i) => [grantPurchase(mail('cruce'), 'Cruce', `prueba-c${i}`), grantPurchase(mail('cruce'), 'Cruce', `prueba-c${i}`), revokePurchase(`prueba-c${i}`)]).flat());
    expect(await invitationOf(mail('cruce'))).toBeNull();
  });

  it('una dirección que falla no frena los demás pases; un fallo general, sí', async () => {
    const pending = async () => (await query<{ email: string }>(`select email from invitations where email like 'cola%@prueba.invalid' and pass_sent_at is null order by email`)).map(r => r.email);
    await query(`insert into invitations (email, role, created_at) values ('cola1@prueba.invalid', 'attendee', '2000-01-01'), ('cola2@prueba.invalid', 'attendee', '2000-01-02')`);
    Object.assign(fail, { to: mail('cola1'), name: 'daily_quota_exceeded' });
    expect((await call('jefa', 'POST', '/api/passes/send', {})).json.sent).toBe(0);
    expect(await pending()).toEqual([mail('cola1'), mail('cola2')]);
    fail.name = 'validation_error';
    await call('jefa', 'POST', '/api/passes/send', {});
    expect(await pending()).toEqual([mail('cola1')]);
    fail.to = '';
  });

  it('el nombre no admite marcas invisibles', async () => {
    expect((await call('jose', 'PATCH', '/api/auth/me', { name: 'Jos\u202eé' })).status).toBe(400);
  });

  it('las acreditaciones son solo para admin y llevan la escuela de quien la enseña', async () => {
    expect((await call('puerta', 'GET', '/api/passes/badges')).status).toBe(403);
    const find = async () => (await call('jefa', 'GET', '/api/passes/badges')).json.badges as { name: string; school: string; label: string; qr: string }[];
    expect((await find()).find(b => b.name === 'José Núñez')).toMatchObject({ school: 'ETSI Industriales', label: 'attendee' });
    expect((await find()).find(b => b.name === 'Puerta')).toMatchObject({ school: '', label: 'organizer' });
    expect((await find()).some(b => b.name === 'Echada')).toBe(false);
    await call('jose', 'PUT', '/api/directory/me', { ...profile, visible: false });
    expect((await find()).find(b => b.name === 'José Núñez')?.school).toBe('');
    await call('jose', 'PUT', '/api/directory/me', profile);
  });

  it('borrar la cuenta conserva una entrada comprada, pero no una invitación', async () => {
    await query(`delete from "user" where email = $1`, [mail('compra')]); await signIn('compra', 'Compradora');
    await invite('fuera', 'attendee', 'Fuera'); await signIn('fuera');
    for (const who of ['compra', 'fuera']) expect((await call(who, 'DELETE', '/api/auth/me')).status).toBe(200);
    expect(await invitationOf(mail('compra'))).toBeTruthy();
    expect(await invitationOf(mail('fuera'))).toBeNull();
  });

  describe('feed', () => {
    const setWindow = (open: boolean) => call('jefa', 'PUT', '/api/feed/window', { opensAt: new Date(Date.now() - 36e5), closesAt: new Date(Date.now() + (open ? 36e5 : -6e4)) });
    let post: { id: string; image: string };

    it('fuera de la ventana solo se lee, y solo con sesión', async () => {
      expect((await setWindow(false)).json.open).toBe(false);
      expect((await call(null, 'GET', '/api/feed')).status).toBe(401);
      expect((await call('jose', 'GET', '/api/feed')).json).toMatchObject({ open: false });
      expect((await call('jose', 'POST', '/api/feed', { text: 'hola' })).json).toEqual({ error: 'closed' });
      expect((await call('jose', 'PUT', '/api/feed/window', { opensAt: 0, closesAt: 1 })).status).toBe(403);
    });

    it('publica con imagen y limita el ritmo', async () => {
      expect((await setWindow(true)).json.open).toBe(true);
      expect((await call('jose', 'POST', '/api/feed', { text: 'x'.repeat(501) })).json).toEqual({ error: 'text' });
      expect((await call('jose', 'POST', '/api/feed', { text: '', image: Buffer.from('<svg onload=alert(1)>').toString('base64') })).json).toEqual({ error: 'image' });
      const res = await call('jose', 'POST', '/api/feed', { text: '<b>Hola</b>', image: JPEG });
      expect(res.status).toBe(200);
      post = res.json.post;
      expect(res.json.post).not.toHaveProperty('email');
      expect(res.json.post).toMatchObject({ author: 'José Núñez', role: 'attendee', text: '<b>Hola</b>', canRemove: true, comments: 0, reactions: [] });
      expect((await call('jose', 'POST', '/api/feed', { text: 'otra' })).status).toBe(429);
    });

    it('las imágenes solo se sirven con sesión y con su tipo real', async () => {
      expect((await call(null, 'GET', post.image)).status).toBe(401);
      expect((await call('puerta', 'GET', post.image)).headers.get('content-type')).toBe('image/jpeg');
    });

    it('las reacciones se ponen y se quitan, y no dicen quién', async () => {
      const react = (who: string, emoji = '🔥') => call(who, 'POST', `/api/feed/${post.id}/react`, { emoji });
      const read = async (who: string) => (await call(who, 'GET', '/api/feed')).json.posts.find((p: { id: string }) => p.id === post.id).reactions;
      await react('puerta'); await react('jefa');
      expect(await read('puerta')).toEqual([{ emoji: '🔥', count: 2, mine: true }]);
      await react('puerta');
      expect(await read('puerta')).toEqual([{ emoji: '🔥', count: 1, mine: false }]);
      expect((await react('puerta', '<script>')).status).toBe(400);
    });

    it('solo se menciona a quien se ve en el directorio, y exige aparecer en él', async () => {
      expect((await call('puerta', 'GET', '/api/feed/people')).json).toEqual({ people: [] });
      expect((await call('puerta', 'POST', `/api/feed/${post.id}/comments`, { text: 'Hola @José Núñez', mentions: [ids.jose] })).status).toBe(200);
      const comments = async () => (await call('jose', 'GET', `/api/feed/${post.id}/comments`)).json.comments;
      expect((await comments())[0].mentions).toEqual([]);
      await call('puerta', 'PUT', '/api/directory/me', profile);
      await query('update feed_usage set comment_at = null where user_id = $1', [ids.puerta]);
      await call('puerta', 'POST', `/api/feed/${post.id}/comments`, { text: 'Hola @José Núñez', mentions: [ids.jose, ids.jefa] });
      expect((await comments())[1].mentions).toEqual([{ id: ids.jose, name: 'José Núñez' }]);
    });

    it('cada cual borra lo suyo y un admin, cualquier cosa', async () => {
      const [first] = (await call('jefa', 'GET', `/api/feed/${post.id}/comments`)).json.comments;
      expect((await call('jose', 'DELETE', `/api/feed/comments/${first.id}`)).status).toBe(404);
      expect((await call('puerta', 'DELETE', `/api/feed/comments/${first.id}`)).status).toBe(200);
      expect((await call('puerta', 'DELETE', `/api/feed/${post.id}`)).status).toBe(404);
      expect((await call('jefa', 'DELETE', `/api/feed/${post.id}`)).status).toBe(200);
      expect((await call('jose', 'GET', post.image)).status).toBe(404);
    });

    it('ni publicar a la vez ni borrar se saltan el ritmo, y hay tope diario de imágenes', async () => {
      const usage = (set: string) => query(`update feed_usage set ${set} where user_id = $1`, [ids.jose]);
      const send = (image?: string) => call('jose', 'POST', '/api/feed', { text: 'a la vez', image });
      await usage('post_at = null');
      const results = await Promise.all([send(), send(), send(), send()]), ok = results.filter(r => r.status === 200);
      expect(ok).toHaveLength(1);
      await call('jose', 'DELETE', `/api/feed/${ok[0].json.post.id}`);
      expect((await send()).status).toBe(429);
      await usage('post_at = null, images = 20');
      expect((await send(JPEG)).json).toEqual({ error: 'images' });
      expect((await send()).status).toBe(200);
    });

    it('un admin ve de quién es; quien pierde el acceso deja de salir', async () => {
      const authors = async () => (await call('jefa', 'GET', '/api/feed')).json.posts.map((p: { email: string }) => p.email);
      expect(await authors()).toContain(mail('jose'));
      await call('jefa', 'DELETE', '/api/auth/invitations', { email: mail('jose') });
      expect(await authors()).not.toContain(mail('jose'));
    });
  });

  it('las escrituras desde otro origen se rechazan', async () => {
    const res = await api.passes.fetch(new Request(`${HOST}/api/passes/scan`, { method: 'POST', headers: { origin: 'https://malo.es', cookie: cookies.puerta }, body: '{}' }));
    expect(res.status).toBe(403);
  });
});
