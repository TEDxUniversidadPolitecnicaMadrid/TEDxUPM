import { useEffect, useState, type FormEvent } from 'react';
import { ROLES, type Role } from '../../api/_roles';
import { event, href, type Locale } from '../data/event';
import { SiteFooter, SiteHeader } from './Site';

// Acceso con código por correo (/:lang/login/) y cuenta (/:lang/cuenta/). La página se prerenderiza vacía de datos:
// todo lo que depende de la sesión se pide a /api/auth/* después de hidratar.
const t = {
  es: {
    login: 'Acceso', loginTitle: 'Entra en tu cuenta',
    loginIntro: 'Solo para personas invitadas. Te enviaremos un código a tu correo.',
    email: 'Correo electrónico', send: 'Enviar código', code: 'Código de 8 cifras', enter: 'Entrar', other: 'Usar otro correo',
    sent: 'Si tu correo tiene acceso, te hemos enviado un código. Caduca en 10 minutos.',
    wrong: 'El código no es correcto.', expired: 'El código ha caducado o has agotado los intentos. Pide otro.',
    tooMany: 'Demasiados intentos. Espera un minuto y vuelve a probar.', error: 'No se ha podido completar. Inténtalo de nuevo.',
    privacy: 'Política de privacidad',
    privacyText: `Responsable: TEDxUniversidad Politécnica Madrid. Finalidad: darte acceso a tu cuenta del evento. Datos: tu correo y, si lo indicas, tu nombre. Conservación: hasta que borres tu cuenta. Acceso, rectificación y supresión desde tu cuenta o en ${event.email}.`,
    account: 'Cuenta', loading: 'Cargando…', role: 'Rol', name: 'Nombre', save: 'Guardar', saved: 'Guardado.',
    signOut: 'Cerrar sesión', remove: 'Borrar mi cuenta', confirmRemove: '¿Borrar tu cuenta y tus datos? No se puede deshacer.',
    roles: { attendee: 'Asistente', speaker: 'Ponente', staff: 'Organización', admin: 'Administración' } as Record<Role, string>,
    invites: 'Invitaciones', invite: 'Invitar', invited: 'Invitación guardada.', revoke: 'Revocar', revoked: 'Invitación revocada.', status: 'Estado',
    active: 'Activa', inactive: 'Revocada', none: 'Todavía no hay invitaciones.', optional: 'Nombre (opcional)',
    errors: { SELF: 'No puedes cambiar tu propio rol ni revocarte.', INVALID_EMAIL: 'El correo no es válido.', INVALID_ROLE: 'Elige un rol.', INVALID_NAME: 'El nombre es demasiado largo.', ADMIN_ONLY: 'Solo la administración principal puede dar o quitar el rol de administración.', ADMIN_ENV: 'Esta persona es de la administración principal: su acceso no se revoca desde la web.' } as Record<string, string>,
  },
  en: {
    login: 'Sign in', loginTitle: 'Sign in to your account',
    loginIntro: 'For invited people only. We will email you a code.',
    email: 'Email', send: 'Send code', code: '8-digit code', enter: 'Sign in', other: 'Use another email',
    sent: 'If your email has access, we have sent you a code. It expires in 10 minutes.',
    wrong: 'The code is not correct.', expired: 'The code has expired or you have used all attempts. Ask for a new one.',
    tooMany: 'Too many attempts. Wait a minute and try again.', error: 'Something went wrong. Please try again.',
    privacy: 'Privacy policy',
    privacyText: `Controller: TEDxUniversidad Politécnica Madrid. Purpose: giving you access to your event account. Data: your email and, if you add it, your name. Retention: until you delete your account. Access, rectification and erasure from your account or at ${event.email}.`,
    account: 'Account', loading: 'Loading…', role: 'Role', name: 'Name', save: 'Save', saved: 'Saved.',
    signOut: 'Sign out', remove: 'Delete my account', confirmRemove: 'Delete your account and your data? This cannot be undone.',
    roles: { attendee: 'Attendee', speaker: 'Speaker', staff: 'Staff', admin: 'Admin' } as Record<Role, string>,
    invites: 'Invitations', invite: 'Invite', invited: 'Invitation saved.', revoke: 'Revoke', revoked: 'Invitation revoked.', status: 'Status',
    active: 'Active', inactive: 'Revoked', none: 'No invitations yet.', optional: 'Name (optional)',
    errors: { SELF: 'You cannot change your own role or revoke yourself.', INVALID_EMAIL: 'The email is not valid.', INVALID_ROLE: 'Choose a role.', INVALID_NAME: 'The name is too long.', ADMIN_ONLY: 'Only the main admins can grant or remove the admin role.', ADMIN_ENV: 'This person is a main admin: their access cannot be revoked from the website.' } as Record<string, string>,
  },
};

// Mismo origen: la cookie de sesión (httpOnly) viaja sola.
const api = (path: string, method = 'GET', body?: object) =>
  fetch(`/api/auth/${path}`, { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body && JSON.stringify(body) });

// Región de estado siempre presente para que los lectores de pantalla anuncien cada cambio.
const Status = ({ msg }: { msg: { text: string; error?: boolean } | null }) =>
  <p className="ac-msg" role="status" data-error={msg?.error || undefined}>{msg?.text}</p>;

export function Login({ locale }: { locale: Locale }) {
  const p = t[locale];
  const [email, setEmail] = useState<string | null>(null); // null: paso del correo; con valor: paso del código
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api('me').then(r => { if (r.ok) location.replace(href(locale, 'cuenta')); }).catch(() => {}); }, [locale]);

  const run = async (e: FormEvent<HTMLFormElement>, step: (f: FormData) => Promise<void>) => {
    e.preventDefault();
    setBusy(true);
    try { await step(new FormData(e.currentTarget)); } catch { setMsg({ text: p.error, error: true }); }
    setBusy(false);
  };
  const send = async (f: FormData) => {
    const value = String(f.get('email')).trim().toLowerCase();
    const r = await api('email-otp/send-verification-otp', 'POST', { email: value, type: 'sign-in' });
    if (r.ok) { setEmail(value); setMsg({ text: p.sent }); } else setMsg({ text: r.status === 429 ? p.tooMany : p.error, error: true });
  };
  const verify = async (f: FormData) => {
    const r = await api('sign-in/email-otp', 'POST', { email, otp: String(f.get('otp')).trim() });
    if (r.ok) { location.assign(href(locale, 'cuenta')); return; }
    const code = r.status === 429 ? 'RATE' : (await r.json().catch(() => ({}))).code;
    setMsg({ text: code === 'RATE' ? p.tooMany : code === 'INVALID_OTP' ? p.wrong : p.expired, error: true });
  };

  return <main id="main" className="cs ac">
    <SiteHeader locale={locale} page="login" />
    <section className="cs-sub" aria-labelledby="ac-title">
      <p className="cs-label">{p.login}</p>
      <h1 id="ac-title">{p.loginTitle}</h1>
      <p className="ac-intro">{p.loginIntro}</p>
      {email === null ?
        <form onSubmit={e => run(e, send)}>
          <label htmlFor="ac-email">{p.email}</label>
          <div className="cs-sub-row">
            <input id="ac-email" name="email" type="email" required maxLength={254} autoComplete="email" />
            <button type="submit" disabled={busy}>{p.send}</button>
          </div>
          <details className="ac-privacy"><summary>{p.privacy}</summary><p>{p.privacyText}</p></details>
        </form> :
        <form onSubmit={e => run(e, verify)}>
          <label htmlFor="ac-otp">{p.code}</label>
          <div className="cs-sub-row">
            <input id="ac-otp" name="otp" type="text" inputMode="numeric" pattern="[0-9]{8}" maxLength={8} required autoComplete="one-time-code" autoFocus />
            <button type="submit" disabled={busy}>{p.enter}</button>
          </div>
          <button type="button" className="ac-link" onClick={() => { setEmail(null); setMsg(null); }}>{p.other}</button>
        </form>}
      <Status msg={msg} />
    </section>
    <SiteFooter locale={locale} />
  </main>;
}

type User = { email: string; name: string; role: Role };

export function Account({ locale }: { locale: Locale }) {
  const p = t[locale];
  const [user, setUser] = useState<User | null>(null);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const toLogin = () => location.replace(href(locale, 'login'));

  useEffect(() => {
    api('me').then(async r => { if (r.ok) setUser(await r.json()); else toLogin(); }).catch(() => setMsg({ text: p.error, error: true }));
  }, [locale]);

  const saveName = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const r = await api('me', 'PATCH', { name: new FormData(e.currentTarget).get('name') }).catch(() => null);
    if (r?.ok) { setUser(await r.json()); setMsg({ text: p.saved }); } else setMsg({ text: p.error, error: true });
  };
  const signOut = async () => { await api('sign-out', 'POST', {}).catch(() => null); toLogin(); };
  const remove = async () => {
    if (!confirm(p.confirmRemove)) return;
    const r = await api('me', 'DELETE').catch(() => null);
    if (r?.ok) toLogin(); else setMsg({ text: p.error, error: true });
  };

  return <main id="main" className="cs ac">
    <SiteHeader locale={locale} page="cuenta" />
    <section className="cs-sub" aria-labelledby="ac-title">
      <p className="cs-label">{p.account}</p>
      <h1 id="ac-title">{user ? user.name || user.email : p.account}</h1>
      {!user ? <p role="status">{msg?.text ?? p.loading}</p> : <>
        <dl className="ac-data">
          <div><dt>{p.email}</dt><dd>{user.email}</dd></div>
          <div><dt>{p.role}</dt><dd>{p.roles[user.role]}</dd></div>
        </dl>
        <form onSubmit={saveName}>
          <label htmlFor="ac-name">{p.name}</label>
          <div className="cs-sub-row">
            <input id="ac-name" name="name" type="text" maxLength={100} autoComplete="name" defaultValue={user.name} />
            <button type="submit">{p.save}</button>
          </div>
        </form>
        <Status msg={msg} />
        <div className="ac-actions">
          <button type="button" className="ac-link" onClick={signOut}>{p.signOut}</button>
          <button type="button" className="ac-link" onClick={remove}>{p.remove}</button>
        </div>
      </>}
    </section>
    {user?.role === 'admin' && <Invitations locale={locale} />}
    <SiteFooter locale={locale} />
  </main>;
}

type Invitation = { email: string; role: Role; name: string | null; revoked_at: string | null };

function Invitations({ locale }: { locale: Locale }) {
  const p = t[locale];
  const [list, setList] = useState<Invitation[]>([]);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const load = () => api('invitations').then(r => r.json()).then(d => setList(d.invitations)).catch(() => setMsg({ text: p.error, error: true }));
  useEffect(() => { load(); }, []);

  const change = async (method: 'POST' | 'DELETE', body: object, ok: string) => {
    const r = await api('invitations', method, body).catch(() => null);
    const error = r && !r.ok ? (await r.json().catch(() => ({}))).error : null;
    setMsg(r?.ok ? { text: ok } : { text: p.errors[error] ?? p.error, error: true });
    if (r?.ok) load();
    return !!r?.ok;
  };
  const invite = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    if (await change('POST', { email: f.get('email'), role: f.get('role'), name: f.get('name') }, p.invited)) form.reset();
  };

  return <section className="cs-sub ac-admin" aria-labelledby="ac-inv-title">
    <h2 id="ac-inv-title">{p.invites}</h2>
    <form onSubmit={invite}>
      <label htmlFor="ac-inv-email">{p.email}</label>
      <input id="ac-inv-email" name="email" type="email" required maxLength={254} autoComplete="off" />
      <label htmlFor="ac-inv-name">{p.optional}</label>
      <input id="ac-inv-name" name="name" type="text" maxLength={100} autoComplete="off" />
      <label htmlFor="ac-inv-role">{p.role}</label>
      <div className="cs-sub-row">
        <select id="ac-inv-role" name="role" required defaultValue="attendee">
          {ROLES.map(r => <option key={r} value={r}>{p.roles[r]}</option>)}
        </select>
        <button type="submit">{p.invite}</button>
      </div>
    </form>
    <Status msg={msg} />
    {list.length === 0 ? <p className="ac-intro">{p.none}</p> :
      <div className="ac-table"><table>
        <thead><tr><th scope="col">{p.email}</th><th scope="col">{p.name}</th><th scope="col">{p.role}</th><th scope="col">{p.status}</th><th scope="col"><span className="sr-only">{p.revoke}</span></th></tr></thead>
        <tbody>{list.map(i => <tr key={i.email}>
          <td>{i.email}</td><td>{i.name}</td><td>{p.roles[i.role]}</td><td>{i.revoked_at ? p.inactive : p.active}</td>
          <td>{!i.revoked_at && <button type="button" className="ac-link" onClick={() => change('DELETE', { email: i.email }, p.revoked)} aria-label={`${p.revoke} ${i.email}`}>{p.revoke}</button>}</td>
        </tr>)}</tbody>
      </table></div>}
  </section>;
}
