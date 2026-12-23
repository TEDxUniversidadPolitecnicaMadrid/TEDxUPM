// Quién entra: una fila activa en `invitations`, venga de una invitación o de una compra. La misma fila es el pase (pass_token).
// La pasarela (WP-05) solo tendrá que llamar a grantPurchase al cobrar y a revokePurchase al devolver el dinero.
import { pool, query } from './_db.js';
import { normalizeEmail, type Role } from './_roles.js';

export type Invitation = { id: string; email: string; role: Role; name: string | null; source: 'invitation' | 'purchase' };

export const invitationOf = async (email: string) =>
  (await query<Invitation>('select id, email, role, name, source from invitations where email = $1 and revoked_at is null', [email]))[0] ?? null;

// Invitar de nuevo cambia el rol y el nombre. Si el acceso estaba revocado, lo reactiva con un QR nuevo (el antiguo deja de valer)
// y la entrada sin usar. Devuelve si el pase ya se había enviado, para no repetir el correo.
export const grantInvitation = async (email: string, role: Role, name: string | null) =>
  (await query<{ id: string; sent: boolean }>(`insert into invitations (email, role, name) values ($1, $2, $3)
    on conflict (email) do update set role = excluded.role, name = excluded.name, created_at = now(),
      pass_token = case when invitations.revoked_at is null then invitations.pass_token else excluded.pass_token end,
      pass_sent_at = case when invitations.revoked_at is null then invitations.pass_sent_at end,
      pass_failed_at = null,
      checked_in_at = case when invitations.revoked_at is null then invitations.checked_in_at end,
      checked_in_by = case when invitations.revoked_at is null then invitations.checked_in_by end,
      -- ponerle el nombre a quien compró no la convierte en invitada: una devolución debe seguir quitándole el acceso
      source = case when invitations.revoked_at is null and invitations.source = 'purchase' and excluded.role = 'attendee' then 'purchase' else 'invitation' end,
      revoked_at = null, revoked_by = null
    returning id, pass_sent_at is not null as sent`, [email, role, name]))[0];

// Todo lo de una compra va en una transacción con la referencia y luego el correo bloqueados, siempre en ese orden:
// así un cobro y una devolución simultáneos ni se pisan ni se esperan mutuamente. Si algo falla lanza: el webhook debe responder con error
// para que la pasarela reintente.
async function transaction<T>(work: (q: <R>(text: string, params: unknown[]) => Promise<R[]>) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await work(async (text, params) => (await client.query(text, params)).rows);
    await client.query('commit');
    return result;
  } catch (e) {
    await client.query('rollback').catch(() => {});
    throw e;
  } finally { client.release(); }
}
const PAID = 'paid_at is not null and refunded_at is null'; // entrada pagada y sin devolver
const LOCK_REFERENCE = 'select pg_advisory_xact_lock(1, hashtext($1))', LOCK_EMAIL = 'select pg_advisory_xact_lock(2, hashtext($1))';

// Cobro confirmado. Se puede repetir y puede llegar después de su devolución. `id` es el pase que hay que enviar (sendPass).
//   granted: acceso nuevo de asistente · already: ya tenía acceso y conserva su rol · duplicate: aviso repetido
//   refunded: ya estaba devuelto · blocked: un admin le quitó el acceso (cobrado y sin acceso: hay que devolver el dinero)
export const grantPurchase = (rawEmail: string, rawName: string | null, reference: string) =>
  transaction<{ result: 'granted' | 'already' | 'duplicate' | 'refunded' | 'blocked'; id?: string }>(async q => {
    const email = normalizeEmail(rawEmail), name = rawName && [...rawName.trim()].slice(0, 100).join('') || null;
    await q(LOCK_REFERENCE, [reference]);
    await q(LOCK_EMAIL, [email]);
    const [purchase] = await q<{ refunded: boolean }>(`insert into purchases (reference, email, paid_at) values ($1, $2, now())
      on conflict (reference) do update set email = excluded.email, paid_at = excluded.paid_at where purchases.paid_at is null
      returning refunded_at is not null as refunded`, [reference, email]);
    if (!purchase) return { result: 'duplicate' };
    if (purchase.refunded) return { result: 'refunded' };
    const [granted] = await q<{ id: string }>(`insert into invitations (email, role, name, source) values ($1, 'attendee', $2, 'purchase')
      on conflict (email) do update set role = 'attendee', name = coalesce(excluded.name, invitations.name), source = 'purchase',
        created_at = now(), pass_token = excluded.pass_token, pass_sent_at = null, pass_failed_at = null,
        checked_in_at = null, checked_in_by = null, revoked_at = null, revoked_by = null
      where invitations.revoked_by = 'refund' returning id`, [email, name]);
    if (granted) return { result: 'granted', id: granted.id };
    const [active] = await q('select 1 from invitations where email = $1 and revoked_at is null', [email]);
    return { result: active ? 'already' : 'blocked' };
  });

// Anula el acceso y cierra sus sesiones en la misma sentencia: pierde el acceso ya, no en su próxima visita.
const REVOKE = `with r as (update invitations set revoked_at = now(), revoked_by = $2 where email = $1 and revoked_at is null returning email),
  u as (select id from "user" where email in (select email from r)), s as (delete from session where "userId" in (select id from u))
  select id from u`;
export const revokeAccess = async (email: string) => {
  const [user] = await query<{ id: string }>(REVOKE, [email, 'admin']);
  // Si ya estaba anulado por una devolución, desde ahora cuenta como anulado por un admin.
  await query(`update invitations set revoked_by = 'admin' where email = $1`, [email]);
  return user?.id ?? null;
};

// Devolución: quita el acceso solo si venía de la compra y no queda otra entrada pagada con ese correo.
export const revokePurchase = (reference: string) => transaction(async q => {
  await q(LOCK_REFERENCE, [reference]);
  const [{ email }] = await q<{ email: string | null }>(`insert into purchases (reference, refunded_at) values ($1, now())
    on conflict (reference) do update set refunded_at = coalesce(purchases.refunded_at, excluded.refunded_at) returning email`, [reference]);
  if (!email) return;
  await q(LOCK_EMAIL, [email]);
  const [keep] = await q(`select 1 from invitations where email = $1 and source <> 'purchase' union all select 1 from purchases where email = $1 and ${PAID}`, [email]);
  if (!keep) await q(REVOKE, [email, 'refund']);
});

// Borrado de cuenta (RGPD): su invitación, que guarda el correo, y el usuario; lo demás (sesiones, ficha, feed) cae en cascada.
// Una entrada pagada se conserva: sigue valiendo en la puerta.
export const deleteAccount = (email: string, userId: string) => transaction(async q => {
  await q(LOCK_EMAIL, [email]);
  await q(`delete from invitations where email = $1 and not exists (select 1 from purchases where email = $1 and ${PAID})`, [email]);
  await q('delete from "user" where id = $1', [userId]);
});
