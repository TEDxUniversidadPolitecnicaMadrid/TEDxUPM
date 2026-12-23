import { useEffect, useState, type FormEvent } from 'react';
import { ROLES, type Role } from '../../api/_roles';
import { roleLabelsFor } from '../../api/_directory';
import { INTERESTS, ROLE_LABELS, SCHOOLS, type Interest, type ProfileInput, type School } from '../data/directory';
import { event, href, type Locale } from '../data/event';
import { speakers } from '../data/final';
import { api, ask, Status, type Msg } from './client';
import { SiteFooter, SiteHeader } from './Site';

// Acceso con código por correo (/:lang/login/) y cuenta (/:lang/cuenta/). La página se prerenderiza vacía de datos:
// todo lo que depende de la sesión se pide a /api/auth/* después de hidratar.
const t = {
  es: {
    loginTitle: 'Entra en tu cuenta',
    loginIntro: 'Para personas invitadas o con entrada. Te enviaremos un código a tu correo.',
    email: 'Correo electrónico', send: 'Enviar código', code: 'Código de 8 cifras', enter: 'Entrar', other: 'Usar otro correo',
    sent: 'Si tu correo tiene acceso, te hemos enviado un código. Caduca en 10 minutos.',
    wrong: 'El código no es correcto.', expired: 'El código ha caducado o has agotado los intentos. Pide otro.',
    tooMany: 'Demasiados intentos. Espera un minuto y vuelve a probar.', error: 'No se ha podido completar. Inténtalo de nuevo.',
    privacy: 'Política de privacidad', privacyLink: 'Leer la política completa',
    privacyText: `${event.name} usa tu correo y, si consta, tu nombre para darte acceso a tu cuenta. La sesión registra tu IP y los datos de tu navegador. Usamos la IP para limitar intentos. Puedes ejercer tus derechos en ${event.email}.`,
    account: 'Mi cuenta', loading: 'Cargando…', role: 'Rol', name: 'Nombre', save: 'Guardar', saved: 'Guardado.', badName: 'El nombre no puede llevar enlaces, correos ni teléfonos.',
    signOut: 'Cerrar sesión', remove: 'Borrar mi cuenta', confirmRemove: '¿Borrar tu cuenta y tus datos? No se puede deshacer. Si te invitaron, perderás tu pase; si compraste la entrada, seguirá siendo válida.',
    pass: 'Tu pase', passHint: 'Enséñalo en la entrada, desde el móvil o impreso. Es personal y vale para una sola entrada.', passAlt: 'Código QR de tu pase', passUsed: 'Ya has entrado con este pase.',
    scanner: 'Control de entrada', screens: 'Pantallas de la sala', feed: 'En directo',
    roles: { attendee: 'Asistente', speaker: 'Ponente', staff: 'Organización', admin: 'Administración' } as Record<Role, string>,
    invites: 'Invitaciones', confirmRevoke: (who: string) => `¿Revocar la invitación de ${who}? Perderá el acceso y su pase dejará de valer.`, invite: 'Invitar', invited: 'Invitación guardada y pase enviado.', notEmailed: 'Invitación guardada, pero el pase no se ha podido enviar. Reenvíalo desde la tabla.', sentCol: 'Pase', passSent: 'Enviado', used: 'Ya ha entrado', unsent: 'Sin enviar', resend: 'Enviar pase', resent: 'Pase enviado.', resendAll: 'Enviar los pases pendientes', sentN: (n: number, left: number) => left ? `Enviados ${n}. Quedan ${left}. Vuelve a intentarlo más tarde. Hay un límite diario de correos.` : `Enviados ${n}. No queda ninguno pendiente.`, csv: 'Descargar la lista (CSV)', badges: 'Imprimir acreditaciones', bought: 'Compra', revoke: 'Revocar', revoked: 'Invitación revocada.', status: 'Estado',
    active: 'Activa', inactive: 'Revocada', none: 'Todavía no hay invitaciones.', optional: 'Nombre (opcional)',
    errors: { SELF: 'No puedes cambiar tu propio rol ni revocarte.', INVALID_EMAIL: 'El correo no es válido.', INVALID_ROLE: 'Elige un rol.', INVALID_NAME: 'El nombre es demasiado largo.', ADMIN_ONLY: 'Solo la administración principal puede dar o quitar el rol de administración.', ADMIN_ENV: 'Esta persona es de la administración principal. Su acceso no se revoca desde la web.' } as Record<string, string>,
    dir: 'Ficha del directorio', goDir: 'Ver el directorio',
    dirIntro: 'Sirve para que otras personas del evento te conozcan. Muestra tu nombre y lo que rellenes aquí, nunca tu correo. Se guarda hasta que borres tu ficha o tu cuenta y, como mucho, un mes después del evento. No pongas datos sensibles (salud, ideología, religión…) en el texto sobre ti. No se admiten enlaces, correos ni teléfonos.',
    visible: 'Aparecer en el directorio',
    visibleHint: 'Al activarlo, das tu consentimiento para que vean tu ficha las demás personas que aparecen, y tú puedes ver las suyas. Puedes retirarlo cuando quieras desactivando esta opción.',
    school: 'Escuela o afiliación', choose: 'Elige una opción', affiliation: 'Universidad, empresa u organización',
    occupation: 'Ocupación (p. ej. «Estudiante de 3.º de Industriales»)', interests: 'Intereses', chosen: (n: number) => `${n} de 5 elegidos`, company: 'Empresa (opcional)',
    bio: 'Sobre ti (opcional, 500 caracteres)', roleLabel: 'Función que quieres mostrar (opcional)', noLabel: 'Ninguna',
    talk: 'Tu charla', noTalk: 'Sin enlazar',
    removeProfile: 'Borrar mi ficha', confirmRemoveProfile: '¿Borrar tu ficha? Saldrás del directorio y se borrarán estos datos.', removedProfile: 'Ficha borrada.',
    dirErrors: {
      name: 'Escribe tu nombre arriba, sin enlaces, correos ni teléfonos, y guárdalo antes de aparecer en el directorio.', school: 'Elige una escuela o «Otra afiliación».',
      affiliation: 'Indica tu universidad, empresa u organización (una línea, 100 caracteres como mucho, sin enlaces, correos ni teléfonos).', occupation: 'Indica tu ocupación (una línea, 100 caracteres como mucho, sin enlaces, correos ni teléfonos).',
      interests: 'Elige entre 1 y 5 intereses.', company: 'La empresa tiene que ser una línea de 100 caracteres como mucho, sin enlaces, correos ni teléfonos.', bio: 'El texto sobre ti no puede llevar enlaces, correos ni teléfonos, ni pasar de 500 caracteres.',
      roleLabel: 'Elige una función de la lista.', talkSlug: 'Esa charla ya está enlazada a otra ficha.',
    } as Record<string, string>,
  },
  en: {
    loginTitle: 'Sign in to your account',
    loginIntro: 'For people who are invited or have a ticket. We will email you a code.',
    email: 'Email', send: 'Send code', code: '8-digit code', enter: 'Sign in', other: 'Use another email',
    sent: 'If your email has access, we have sent you a code. It expires in 10 minutes.',
    wrong: 'The code is not correct.', expired: 'The code has expired or you have used all attempts. Ask for a new one.',
    tooMany: 'Too many attempts. Wait a minute and try again.', error: 'Something went wrong. Please try again.',
    privacy: 'Privacy policy', privacyLink: 'Read the full policy',
    privacyText: `${event.name} uses your email address and your name, if available, to give you access to your account. Your session records your IP address and browser details. We use your IP address to limit sign-in attempts. You can exercise your rights at ${event.email}.`,
    account: 'My account', loading: 'Loading…', role: 'Role', name: 'Name', save: 'Save', saved: 'Saved.', badName: 'The name cannot include links, emails or phone numbers.',
    signOut: 'Sign out', remove: 'Delete my account', confirmRemove: 'Delete your account and your data? This cannot be undone. If you were invited, you will lose your pass; if you bought a ticket, it stays valid.',
    pass: 'Your pass', passHint: 'Show it at the door, on your phone or printed. It is personal and valid for one entry.', passAlt: 'QR code of your pass', passUsed: 'You have already entered with this pass.',
    scanner: 'Check-in', screens: 'Venue screens', feed: 'Live',
    roles: { attendee: 'Attendee', speaker: 'Speaker', staff: 'Staff', admin: 'Admin' } as Record<Role, string>,
    invites: 'Invitations', confirmRevoke: (who: string) => `Revoke the invitation for ${who}? They will lose access and their pass will stop working.`, invite: 'Invite', invited: 'Invitation saved and pass sent.', notEmailed: 'Invitation saved, but the pass could not be sent. Resend it from the table.', sentCol: 'Pass', passSent: 'Sent', used: 'Already in', unsent: 'Not sent', resend: 'Send pass', resent: 'Pass sent.', resendAll: 'Send pending passes', sentN: (n: number, left: number) => left ? `${n} sent. ${left} left. Try again later. There is a daily email limit.` : `${n} sent. None left.`, csv: 'Download the list (CSV)', badges: 'Print badges', bought: 'Purchase', revoke: 'Revoke', revoked: 'Invitation revoked.', status: 'Status',
    active: 'Active', inactive: 'Revoked', none: 'No invitations yet.', optional: 'Name (optional)',
    errors: { SELF: 'You cannot change your own role or revoke yourself.', INVALID_EMAIL: 'The email is not valid.', INVALID_ROLE: 'Choose a role.', INVALID_NAME: 'The name is too long.', ADMIN_ONLY: 'Only the main admins can grant or remove the admin role.', ADMIN_ENV: 'This person is a main admin. Their access cannot be revoked from the website.' } as Record<string, string>,
    dir: 'Directory profile', goDir: 'Open the directory',
    dirIntro: 'It helps other people at the event get to know you. It shows your name and what you fill in here, never your email. It is kept until you delete your profile or your account and, at the latest, one month after the event. Do not put sensitive data (health, beliefs, religion…) in the text about you. Links, emails and phone numbers are not allowed.',
    visible: 'Appear in the directory',
    visibleHint: 'By turning this on, you consent to the other people who appear seeing your profile, and you can see theirs. You can withdraw at any time by turning it off.',
    school: 'School or affiliation', choose: 'Choose an option', affiliation: 'University, company or organisation',
    occupation: 'Occupation (e.g. "3rd-year Industrial Engineering student")', interests: 'Interests', chosen: (n: number) => `${n} of 5 chosen`, company: 'Company (optional)',
    bio: 'About you (optional, 500 characters)', roleLabel: 'Role you want to show (optional)', noLabel: 'None',
    talk: 'Your talk', noTalk: 'Not linked',
    removeProfile: 'Delete my profile', confirmRemoveProfile: 'Delete your profile? You will leave the directory and this data will be deleted.', removedProfile: 'Profile deleted.',
    dirErrors: {
      name: 'Write your name above, without links, emails or phone numbers, and save it before appearing in the directory.', school: 'Choose a school or "Other affiliation".',
      affiliation: 'Enter your university, company or organisation (one line, 100 characters max, no links, emails or phone numbers).', occupation: 'Enter your occupation (one line, 100 characters max, no links, emails or phone numbers).',
      interests: 'Choose between 1 and 5 interests.', company: 'The company must be one line of 100 characters max, with no links, emails or phone numbers.', bio: 'The text about you cannot include links, emails or phone numbers, or be longer than 500 characters.',
      roleLabel: 'Choose a role from the list.', talkSlug: 'That talk is already linked to another profile.',
    } as Record<string, string>,
  },
};

export function Login({ locale }: { locale: Locale }) {
  const p = t[locale];
  const [email, setEmail] = useState<string | null>(null); // null: paso del correo; con valor: paso del código
  const [msg, setMsg] = useState<Msg>(null);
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
    <section className="cs-sub ac-split" aria-labelledby="ac-title">
      <div>
        <h1 id="ac-title">{p.loginTitle}</h1>
        <p className="ac-intro">{p.loginIntro}</p>
      </div>
      <div>
      {email === null ?
        <form onSubmit={e => run(e, send)}>
          <label htmlFor="ac-email">{p.email}</label>
          <div className="cs-sub-row">
            <input id="ac-email" name="email" type="email" required maxLength={254} autoComplete="email" />
            <button type="submit" disabled={busy}>{p.send}</button>
          </div>
          <details className="ac-privacy"><summary>{p.privacy}</summary><p>{p.privacyText} <a className="cs-policy-link" href={href(locale, 'privacidad')}>{p.privacyLink}</a></p></details>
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
      </div>
    </section>
    <SiteFooter locale={locale} />
  </main>;
}

type User = { email: string; name: string; role: Role };

export function Account({ locale }: { locale: Locale }) {
  const p = t[locale];
  const [user, setUser] = useState<User | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const toLogin = () => location.replace(href(locale, 'login'));

  useEffect(() => {
    api('me').then(async r => { if (r.ok) setUser(await r.json()); else toLogin(); }).catch(() => setMsg({ text: p.error, error: true }));
  }, [locale]);

  const saveName = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const r = await api('me', 'PATCH', { name: new FormData(e.currentTarget).get('name') }).catch(() => null);
    if (r?.ok) { setUser(await r.json()); setMsg({ text: p.saved }); } else setMsg({ text: r?.status === 400 ? p.badName : p.error, error: true });
  };
  const signOut = async () => { await api('sign-out', 'POST', {}).catch(() => null); toLogin(); };
  const remove = async () => {
    if (!await ask(p.confirmRemove, locale)) return;
    const r = await api('me', 'DELETE').catch(() => null);
    if (r?.ok) toLogin(); else setMsg({ text: p.error, error: true });
  };

  return <main id="main" className="cs ac">
    <SiteHeader locale={locale} page="cuenta" />
    <section className="cs-sub ac-split" aria-labelledby="ac-title">
      <div>
        <h1 id="ac-title">{p.account}</h1>
        {user && <dl className="ac-data">
          <div><dt>{p.email}</dt><dd>{user.email}</dd></div>
          <div><dt>{p.role}</dt><dd>{p.roles[user.role]}</dd></div>
        </dl>}
      </div>
      {!user ? <p role="status">{msg?.text ?? p.loading}</p> : <div>
        <form onSubmit={saveName}>
          <label htmlFor="ac-name">{p.name}</label>
          <div className="cs-sub-row">
            <input id="ac-name" name="name" type="text" maxLength={100} autoComplete="name" defaultValue={user.name} />
            <button type="submit">{p.save}</button>
          </div>
        </form>
        <Status msg={msg} />
        <div className="ac-actions">
          <a className="ac-link" href={href(locale, 'feed')}>{p.feed}</a>
          {(user.role === 'staff' || user.role === 'admin') && <><a className="ac-link" href={href(locale, 'escaner')}>{p.scanner}</a><a className="ac-link" href={href(locale, 'pantalla')}>{p.screens}</a></>}
          <button type="button" className="ac-link" onClick={signOut}>{p.signOut}</button>
          <button type="button" className="ac-delete" onClick={remove}>{p.remove}</button>
        </div>
      </div>}
    </section>
    {user && <Pass locale={locale} />}
    {user && <DirectoryProfile locale={locale} role={user.role} />}
    {user?.role === 'admin' && <Invitations locale={locale} />}
    <SiteFooter locale={locale} />
  </main>;
}

// Pase con QR (WP-06). Quien es admin solo por ADMIN_EMAILS no tiene pase hasta que otra persona le invite: no se muestra nada.
function Pass({ locale }: { locale: Locale }) {
  const p = t[locale];
  const [pass, setPass] = useState<{ name: string; role: Role; status: string; qr: string } | null>(null);
  useEffect(() => { api('/api/passes/me').then(r => r.ok ? r.json() : null).then(d => setPass(d?.pass ?? null)).catch(() => {}); }, []);
  if (!pass) return null;
  return <section className="cs-sub ac-split" aria-labelledby="ac-pass-title">
    <div>
    <h2 id="ac-pass-title">{p.pass}</h2>
    <p className="ac-intro">{pass.status === 'used' ? p.passUsed : p.passHint}</p>
    </div>
    <figure className="ac-pass" data-used={pass.status === 'used' || undefined}>
      <img src={`data:image/svg+xml,${encodeURIComponent(pass.qr)}`} alt={p.passAlt} width={280} height={280} />
      <figcaption><strong>{pass.name}</strong><span>{p.roles[pass.role]}</span></figcaption>
    </figure>
  </section>;
}

// Ficha del directorio (WP-07). Los name de los campos son los del contrato: la API devuelve en `error` el campo que falla.
function DirectoryProfile({ locale, role }: { locale: Locale; role: Role }) {
  const p = t[locale];
  const [profile, setProfile] = useState<ProfileInput | null | undefined>(undefined); // undefined: cargando; null: aún sin ficha
  const [school, setSchool] = useState('');
  const [interests, setInterests] = useState<Interest[]>([]);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [resets, setResets] = useState(0); // al borrar la ficha, el formulario vuelve a empezar vacío
  const [msg, setMsg] = useState<Msg>(null);
  useEffect(() => {
    api('/api/directory/me').then(r => r.ok ? r.json() : Promise.reject()).then(d => { setProfile(d.profile); setSchool(d.profile?.school ?? ''); setInterests(d.profile?.interests ?? []); })
      .catch(() => setMsg({ text: p.error, error: true }));
  }, []);
  // El campo con error queda marcado y descrito por el mensaje de estado.
  const bad = (k: string, hint?: string) =>
    ({ 'aria-invalid': invalid === k || undefined, 'aria-describedby': [hint, invalid === k && 'ac-dir-msg'].filter(Boolean).join(' ') || undefined });

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), s = (k: string) => String(f.get(k) ?? '').replace(/\r\n?/g, '\n').trim() || null;
    const r = await api('/api/directory/me', 'PUT', {
      visible: f.has('visible'), school: f.get('school'), affiliation: s('affiliation'), occupation: s('occupation'), interests: f.getAll('interests'),
      company: s('company'), bio: s('bio'), roleLabel: s('roleLabel'), talkSlug: s('talkSlug'),
    }).catch(() => null);
    if (r?.ok) { setProfile((await r.json()).profile); setInvalid(null); setMsg({ text: p.saved }); return; }
    const field = r ? (await r.json().catch(() => ({}))).error : undefined;
    setInvalid(field ?? null);
    setMsg({ text: p.dirErrors[field] ?? p.error, error: true });
    if (field) (document.getElementsByName(field)[0] as HTMLElement | undefined)?.focus();
  };
  const removeProfile = async () => {
    if (!await ask(p.confirmRemoveProfile, locale)) return;
    const r = await api('/api/directory/me', 'DELETE').catch(() => null);
    if (!r?.ok) { setMsg({ text: p.error, error: true }); return; }
    setProfile(null); setSchool(''); setInterests([]); setInvalid(null); setResets(n => n + 1); setMsg({ text: p.removedProfile });
  };

  return <section className="cs-sub ac-split" aria-labelledby="ac-dir-title">
    <div>
      <h2 id="ac-dir-title">{p.dir}</h2>
      <p className="ac-intro">{p.dirIntro}</p>
    </div>
    {profile === undefined ? <p role="status">{msg?.text ?? p.loading}</p> : <div>
      <form key={resets} onSubmit={save}>
        <label className="cs-sub-consent"><input type="checkbox" role="switch" name="visible" defaultChecked={profile?.visible ?? false} {...bad('visible', 'ac-dir-hint')} />{p.visible}</label>
        <p id="ac-dir-hint" className="ac-intro">{p.visibleHint}</p>
        <label htmlFor="ac-dir-school">{p.school}</label>
        <select id="ac-dir-school" name="school" required value={school} onChange={e => setSchool(e.target.value)} {...bad('school')}>
          <option value="" disabled>{p.choose}</option>
          {(Object.keys(SCHOOLS) as School[]).map(k => <option key={k} value={k}>{SCHOOLS[k][locale]}</option>)}
        </select>
        {school === 'other' && <>
          <label htmlFor="ac-dir-affiliation">{p.affiliation}</label>
          <input id="ac-dir-affiliation" name="affiliation" type="text" required maxLength={100} defaultValue={profile?.affiliation ?? ''} {...bad('affiliation')} />
        </>}
        <label htmlFor="ac-dir-occupation">{p.occupation}</label>
        <input id="ac-dir-occupation" name="occupation" type="text" required maxLength={100} defaultValue={profile?.occupation ?? ''} {...bad('occupation')} />
        <fieldset {...bad('interests')}>
          <legend>{p.interests} <span aria-live="polite">({p.chosen(interests.length)})</span></legend>
          <div className="ac-checks">{(Object.keys(INTERESTS) as Interest[]).map(k =>
            <label key={k}><input type="checkbox" name="interests" value={k} checked={interests.includes(k)} disabled={interests.length >= 5 && !interests.includes(k)}
              onChange={e => setInterests(e.currentTarget.checked ? [...interests, k] : interests.filter(i => i !== k))} />{INTERESTS[k][locale]}</label>)}
          </div>
        </fieldset>
        <label htmlFor="ac-dir-company">{p.company}</label>
        <input id="ac-dir-company" name="company" type="text" maxLength={100} autoComplete="organization" defaultValue={profile?.company ?? ''} {...bad('company')} />
        <label htmlFor="ac-dir-bio">{p.bio}</label>
        <textarea id="ac-dir-bio" name="bio" maxLength={500} rows={4} defaultValue={profile?.bio ?? ''} {...bad('bio')} />
        <label htmlFor="ac-dir-role">{p.roleLabel}</label>
        <select id="ac-dir-role" name="roleLabel" defaultValue={profile?.roleLabel ?? ''} {...bad('roleLabel')}>
          <option value="">{p.noLabel}</option>
          {roleLabelsFor(role).map(l => <option key={l} value={l}>{ROLE_LABELS[l][locale]}</option>)}
        </select>
        {role === 'speaker' && <>
          <label htmlFor="ac-dir-talk">{p.talk}</label>
          <select id="ac-dir-talk" name="talkSlug" defaultValue={profile?.talkSlug ?? ''} {...bad('talkSlug')}>
            <option value="">{p.noTalk}</option>
            {speakers.map(s => <option key={s.slug} value={s.slug}>{s.name}</option>)}
          </select>
        </>}
        <button type="submit">{p.save}</button>
      </form>
      <Status msg={msg} id="ac-dir-msg" />
      <div className="ac-actions">
        {/* La página del directorio la hace otra persona (WP-07); aquí solo se enlaza. */}
        <a className="ac-link" href={href(locale, 'directorio')}>{p.goDir}</a>
        {profile && <button type="button" className="ac-delete" onClick={removeProfile}>{p.removeProfile}</button>}
      </div>
    </div>}
  </section>;
}

type Invitation = { id: string; email: string; role: Role; name: string | null; source: 'invitation' | 'purchase'; revoked_at: string | null; pass_sent_at: string | null; checked_in_at: string | null };

function Invitations({ locale }: { locale: Locale }) {
  const p = t[locale];
  const [list, setList] = useState<Invitation[]>([]);
  const [msg, setMsg] = useState<Msg>(null);
  const load = () => api('invitations').then(r => r.json()).then(d => setList(d.invitations)).catch(() => setMsg({ text: p.error, error: true }));
  useEffect(() => { load(); }, []);

  const change = async (method: 'POST' | 'DELETE', body: object, ok: string) => {
    const r = await api('invitations', method, body).catch(() => null);
    const error = r && !r.ok ? (await r.json().catch(() => ({}))).error : null;
    const emailed = r?.ok && method === 'POST' ? (await r.json().catch(() => ({}))).emailed : true;
    setMsg(r?.ok ? (emailed ? { text: ok } : { text: p.notEmailed, error: true }) : { text: p.errors[error] ?? p.error, error: true });
    if (r?.ok) load();
    return !!r?.ok;
  };
  const invite = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    if (await change('POST', { email: f.get('email'), role: f.get('role'), name: f.get('name') }, p.invited)) form.reset();
  };

  const [sending, setSending] = useState(false);
  const send = async (id?: string) => {
    setSending(true);
    // Sin id, por lotes hasta que no quede ninguno o uno falle (p. ej. por el límite diario de Resend).
    let total = 0, d: { sent: number; left: number } | null;
    do {
      d = await api('/api/passes/send', 'POST', { id }).then(r => r.ok ? r.json() : null).catch(() => null);
      total += d?.sent ?? 0;
      if (!id && d) setMsg({ text: p.sentN(total, d.left), error: !d.sent && d.left > 0 });
    } while (!id && d?.sent && d.left);
    if (!d || (id && !d.sent)) setMsg({ text: p.error, error: true }); else if (id) setMsg({ text: p.resent });
    setSending(false); load();
  };

  return <section className="cs-sub ac-split ac-admin" aria-labelledby="ac-inv-title">
    <div>
    <h2 id="ac-inv-title">{p.invites}</h2>
    <div className="ac-actions">
      {list.some(i => !i.revoked_at && !i.pass_sent_at) && <button type="button" className="ac-link" disabled={sending} onClick={() => send()}>{p.resendAll}</button>}
      <a className="ac-link" href="/api/passes/list.csv" download>{p.csv}</a>
      <a className="ac-link" href={href(locale, 'acreditaciones')}>{p.badges}</a>
    </div>
    </div>
    <div>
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
    </div>
    {list.length === 0 ? <p className="ac-intro">{p.none}</p> :
      <div className="ac-table"><table>
        <thead><tr><th scope="col">{p.email}</th><th scope="col">{p.name}</th><th scope="col">{p.role}</th><th scope="col">{p.status}</th><th scope="col">{p.sentCol}</th><th scope="col"><span className="sr-only">{p.revoke}</span></th></tr></thead>
        <tbody>{list.map(i => <tr key={i.email}>
          <td>{i.email}</td><td>{i.name}</td><td>{p.roles[i.role]}{i.source === 'purchase' && `, ${p.bought.toLowerCase()}`}</td><td>{i.revoked_at ? p.inactive : p.active}</td>
          <td>{!i.revoked_at && <>{i.checked_in_at ? p.used : i.pass_sent_at ? p.passSent : p.unsent} <button type="button" className="ac-delete" disabled={sending} onClick={() => send(i.id)} aria-label={`${p.resend} ${i.email}`}>{p.resend}</button></>}</td>
          <td>{!i.revoked_at && <button type="button" className="ac-delete" onClick={async () => { if (await ask(p.confirmRevoke(i.name || i.email), locale)) change('DELETE', { email: i.email }, p.revoked); }} aria-label={`${p.revoke} ${i.email}`}>{p.revoke}</button>}</td>
        </tr>)}</tbody>
      </table></div>}
  </section>;
}
