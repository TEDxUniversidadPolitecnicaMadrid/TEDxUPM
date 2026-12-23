import { useEffect, useState } from 'react';
import { ROLE_LABELS, type Badge, type RoleLabel } from '../data/directory';
import { href, type Locale } from '../data/event';
import { api } from './client';
import { SiteHeader } from './Site';
import { TedxMark } from './TedxMark';

// Acreditaciones para imprimir (WP-08), solo admin: A6, cuatro por folio A4. La credencial va siempre en español.
const t = {
  es: {
    title: 'Acreditaciones', loading: 'Cargando…', login: 'Entra en tu cuenta para continuar.', loginLink: 'Entrar', denied: 'Esta página es solo para administración.', error: 'No se ha podido cargar. Inténtalo de nuevo.',
    intro: 'Una por cada pase activo, cuatro por folio A4. Al imprimir, elige escala 100 % y activa los gráficos de fondo. El QR es el del pase: si revocas a alguien y le vuelves a invitar, imprime su acreditación de nuevo.',
    find: 'Buscar por nombre', role: 'Rol', all: 'Todos', print: 'Imprimir', count: (n: number, pages: number) => `${n} ${n === 1 ? 'acreditación' : 'acreditaciones'} en ${pages} ${pages === 1 ? 'folio' : 'folios'}`, none: 'No hay acreditaciones con ese filtro.',
    unnamed: (n: number) => `${n} sin nombre: saldrán con el hueco en blanco. Puedes ponérselo en Mi cuenta, volviendo a invitar con el nombre.`,
  },
  en: {
    title: 'Badges', loading: 'Loading…', login: 'Sign in to continue.', loginLink: 'Sign in', denied: 'This page is for admins only.', error: 'Could not load. Please try again.',
    intro: 'One per active pass, four per A4 sheet, always in Spanish. When printing, choose 100% scale and turn on background graphics. The QR code is the one on the pass: if you revoke someone and invite them again, print their badge again.',
    find: 'Search by name', role: 'Role', all: 'All', print: 'Print', count: (n: number, pages: number) => `${n} ${n === 1 ? 'badge' : 'badges'} on ${pages} ${pages === 1 ? 'sheet' : 'sheets'}`, none: 'No badges match that filter.',
    unnamed: (n: number) => `${n} without a name: that space will be blank. You can add it in My account by inviting them again with the name.`,
  },
};
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function Badges({ locale }: { locale: Locale }) {
  const p = t[locale];
  const [state, setState] = useState<Badge[] | 'loading' | 'login' | 'denied' | 'error'>('loading');
  const [find, setFind] = useState('');
  const [label, setLabel] = useState<RoleLabel | ''>('');
  useEffect(() => {
    api('/api/passes/badges').then(async r => setState(r.ok ? (await r.json()).badges : r.status === 401 ? 'login' : r.status === 403 ? 'denied' : 'error')).catch(() => setState('error'));
  }, []);
  const list = Array.isArray(state) ? state.filter(b => (!label || b.label === label) && plain(b.name).includes(plain(find.trim()))) : [];
  const sheets = Array.from({ length: Math.ceil(list.length / 4) }, (_, i) => list.slice(i * 4, i * 4 + 4));
  const unnamed = list.filter(b => !b.name).length;

  return <main id="main" className="cs ac wf dir bd">
    <style>{'@page{size:A4 portrait;margin:0}'}</style>
    <SiteHeader locale={locale} page="acreditaciones" />
    <div className="dir-content bd-tools">
      <h1>{p.title}</h1>
      {!Array.isArray(state) ? <><p role="status">{p[state]}</p>{state === 'login' && <a className="ac-link" href={href(locale, 'login')}>{p.loginLink}</a>}</> : <>
        <p className="dir-muted">{p.intro}</p>
        <form onSubmit={e => { e.preventDefault(); window.print(); }}>
          <label>{p.find}<input type="search" value={find} onChange={e => setFind(e.target.value)} /></label>
          <label>{p.role}<select value={label} onChange={e => setLabel(e.target.value as RoleLabel | '')}>
            <option value="">{p.all}</option>{Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v[locale]}</option>)}
          </select></label>
          <button type="submit" className="fd-solid" disabled={!list.length}>{p.print}</button>
        </form>
        <p role="status">{list.length ? p.count(list.length, sheets.length) : p.none}</p>
        {unnamed > 0 && <p>{p.unnamed(unnamed)}</p>}
      </>}
    </div>
    {sheets.map(sheet => <div key={sheet[0].id} className="bd-sheet">{sheet.map(b => <article key={b.id} className="bd-card" data-label={b.label}>
      <header><TedxMark /><span>Universidad<br />Politécnica Madrid</span></header>
      <div><h2 data-long={b.name.length > 48 ? 2 : b.name.length > 24 ? 1 : undefined}>{b.name}</h2>{b.school && <p>{b.school}</p>}</div>
      <footer><strong>{ROLE_LABELS[b.label].es}</strong><img src={`data:image/svg+xml,${encodeURIComponent(b.qr)}`} alt="" /></footer>
    </article>)}</div>)}
  </main>;
}
