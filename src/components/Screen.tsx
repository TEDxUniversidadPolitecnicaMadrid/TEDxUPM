import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { event, href, type Locale } from '../data/event';
import { SCHOOLS, type School } from '../data/directory';
import { VIEWS, viewsOf, type ScreenData, type ScreenPost, type View } from '../data/screen';
import { remaining, START, X } from './ComingSoon';
import { initialsOf } from './DirectoryCard';
import { layoutDirectory } from './DirectoryGraph';
import { timeAgo } from './Feed';
import { SiteFooter, SiteHeader } from './Site';
import { TedxMark } from './TedxMark';

const t = {
  es: {
    title: 'Pantallas de la sala', loading: 'Cargando…', login: 'Entra en tu cuenta para abrir la pantalla.', loginLink: 'Entrar', denied: 'Esta página es solo para la organización.',
    error: 'No se ha podido cargar. Se vuelve a intentar sola.', offline: 'Sin conexión. Se muestra lo último.',
    views: { espera: 'Espera', llegadas: 'Llegadas', mapa: 'Mapa', directo: 'En directo' } as Record<View, string>, rotate: 'Todas', now: 'ahora mismo',
    units: ['días', 'horas', 'min', 'seg'], meta: ['26 de febrero de 2027', 'ETSII, Madrid'], welcome: 'Hoy es el día',
    arrived: (n: number) => n === 1 ? 'persona ha llegado' : 'personas han llegado',
    map: 'Mapa por escuela', people: (n: number) => n === 1 ? 'persona en el directorio' : 'personas en el directorio', join: 'Activa tu ficha en Mi cuenta para salir en el mapa.',
    noArrivals: 'Todavía no ha llegado nadie.', noMap: 'Todavía no hay fichas en el directorio.', noPosts: 'Todavía no hay publicaciones para la pantalla.',
  },
  en: {
    title: 'Venue screens', loading: 'Loading…', login: 'Sign in to open the screen.', loginLink: 'Sign in', denied: 'This page is for the organising team only.',
    error: 'Could not load. It will retry by itself.', offline: 'No connection. Showing the latest content.',
    views: { espera: 'Waiting', llegadas: 'Arrivals', mapa: 'Map', directo: 'Live' } as Record<View, string>, rotate: 'All', now: 'just now',
    units: ['days', 'hours', 'min', 'sec'], meta: ['26 February 2027', 'ETSII, Madrid'], welcome: 'The day is here',
    arrived: (n: number) => n === 1 ? 'person has arrived' : 'people have arrived',
    map: 'Map by school', people: (n: number) => n === 1 ? 'person in the directory' : 'people in the directory', join: 'Turn on your profile in My account to appear on the map.',
    noArrivals: 'Nobody has arrived yet.', noMap: 'There are no profiles in the directory yet.', noPosts: 'There are no posts for the screen yet.',
  },
};

const REFRESH = 20_000, TURN = 15_000;

// La sala de /preview, montada una sola vez para todas las vistas: en la espera se ve la X; en las llegadas, la máquina ya montada.
// Su movimiento va ligado al scroll; aquí no lo hay, así que lo lleva un bloque invisible que sube o baja (.sn-scroll).
function Room() {
  const canvas = useRef<HTMLCanvasElement>(null), scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let off = () => {}, gone = false;
    // Sin WebGL queda el resplandor rojo sobre negro.
    import('./final3d').then(async ({ mountHero }) => { if (gone) return; off = await mountHero(canvas.current!, scroll.current!, () => {}); if (gone) off(); }).catch(() => {});
    return () => { gone = true; off(); };
  }, []);
  return <div className="sn-room" aria-hidden="true"><canvas ref={canvas} /><div className="wf-shade" /><div ref={scroll} className="sn-scroll" /></div>;
}

function Waiting({ locale }: { locale: Locale }) {
  const p = t[locale];
  const [left, setLeft] = useState(() => remaining(START - Date.now()));
  useEffect(() => {
    const id = setInterval(() => setLeft(remaining(START - Date.now())), 1000);
    return () => clearInterval(id);
  }, []);
  return <section className="sn-low">
    <div>
      <p className="wf-date"><time dateTime={event.date}><span className="sr-only">{p.meta[0]}</span><b aria-hidden="true">26.02.2027</b></time><span>{p.meta[1]}</span></p>
      <h1 className="wf-mark"><TedxMark /><span className="sr-only">TEDx</span><span>Universidad Politécnica Madrid</span></h1>
    </div>
    {left.every(n => n === 0) ? <p className="sn-title">{p.welcome}</p>
      : <div className="sn-count" role="timer">{left.map((n, i) => <div key={p.units[i]}><b>{String(n).padStart(2, '0')}</b><span>{p.units[i]}</span></div>)}</div>}
  </section>;
}

function SchoolMap({ locale, schools }: { locale: Locale; schools: ScreenData['schools'] }) {
  const p = t[locale];
  const total = schools.reduce((sum, { people }) => sum + people, 0);
  // El mismo corro del directorio, con puntos en vez de personas. Se estira hacia el lado largo de la pantalla para que los nombres sean más grandes,
  // y se abre lo necesario para dejar el total en el centro.
  const groups = useMemo(() => {
    const ring = layoutDirectory(schools.flatMap(({ school, people }) => Array.from({ length: people }, (_, i) => ({ id: `${school}-${String(i).padStart(4, '0')}`, school }))));
    const [wide, tall] = innerWidth > innerHeight ? [1.6, 1] : [1.2, 1.6], room = 370 + Math.max(...ring.map(g => g.radius)), open = Math.max(1, room / (Math.hypot(ring[0].center.x, ring[0].center.y) || room));
    return ring.map(({ school, center, radius, nodes }) => ({
      school, radius, x: center.x * open * wide, y: ring.length === 1 ? -room : center.y * open * tall, dots: nodes.map(node => [node.x - center.x, node.y - center.y]),
    }));
  }, [schools]);
  const left = Math.min(-600, ...groups.map(g => g.x - g.radius - 110)), right = Math.max(600, ...groups.map(g => g.x + g.radius + 110));
  const top = Math.min(...groups.map(g => g.y - g.radius - 80)), bottom = Math.max(260, ...groups.map(g => g.y + g.radius + 30));
  // Con mucha gente el dibujo se aleja: la letra crece para compensarlo.
  const zoom = Math.min(1.5, Math.max(1, (right - left) / 2400));
  const name = (school: School) => school === 'other' ? SCHOOLS.other[locale] : school.toUpperCase();
  return <section className="sn-map">
    <h1 className="sr-only">{p.map}</h1>
    <svg viewBox={`${left} ${top} ${right - left} ${bottom - top}`} role="img" aria-label={`${total} ${p.people(total)}. ${schools.map(({ school, people }) => `${name(school)}: ${people}`).join(', ')}`}>
      <g transform={`scale(${zoom})`}><path className="sn-x" d={X} transform="translate(-80 -300) scale(1.6)" /><text className="sn-total" y={64}>{total}</text><text y={132}>{p.people(total)}</text><text className="sn-join" y={180}>{p.join}</text></g>
      {groups.map(({ school, radius, x, y, dots }) => <g key={school} className="sn-group" transform={`translate(${x} ${y})`}>
        <circle className="sn-school" r={radius + 24} />
        {dots.map(([dx, dy], i) => <circle key={i} className="sn-dot" cx={dx} cy={dy} r={15} />)}
        <text y={-radius - 38} style={{ fontSize: 38 * zoom }}>{name(school)} <tspan>{dots.length}</tspan></text>
      </g>)}
    </svg>
  </section>;
}

// Las publicaciones llegan como avisos en un móvil: de la más antigua a la más nueva, cada una entra arriba y empuja a las demás.
// Una aprobada con la vista abierta entra igual.
const NOTICES = 6, PACE = 1800;
function Live({ locale, posts }: { locale: Locale; posts: ScreenPost[] }) {
  const recent = posts.slice(0, NOTICES), list = useRef<HTMLUListElement>(null), tops = useRef(new Map<string, number>());
  const [count, setCount] = useState(1);
  useEffect(() => {
    if (count >= recent.length) return;
    const id = setTimeout(() => setCount(count + 1), PACE);
    return () => clearTimeout(id);
  }, [count, recent.length]);
  const shown = recent.slice(Math.max(0, recent.length - count));
  const ids = shown.map(post => post.id).join();
  useLayoutEffect(() => {
    const before = tops.current, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    tops.current = new Map();
    for (const item of list.current!.children as HTMLCollectionOf<HTMLElement>) {
      const id = item.dataset.id!, from = before.get(id), top = item.offsetTop;
      tops.current.set(id, top);
      if (still || from === top) continue;
      item.animate(from === undefined ? [{ opacity: 0, transform: 'translateY(-40%) scale(.96)' }, { opacity: 1, transform: 'none' }] : [{ transform: `translateY(${from - top}px)` }, { transform: 'none' }],
        { duration: 500, easing: 'cubic-bezier(.23,1,.32,1)' });
    }
  }, [ids]);
  return <section className="sn-live">
    <div><svg className="sn-x" viewBox="4 4 92 92" aria-hidden="true"><path d={X} /></svg><h1 className="sn-title">{t[locale].views.directo}</h1></div>
    <ul ref={list}>{shown.map(post => <li key={post.id} data-id={post.id}>
      <span className="sn-who" aria-hidden="true">{initialsOf(post.author)}</span>
      <div>
        <h2>{post.author} <time dateTime={post.createdAt}>{timeAgo(post.createdAt, locale, t[locale].now)}</time></h2>
        {post.text && <p>{post.text}</p>}
        {post.reactions.length > 0 && <p className="sn-react">{post.reactions.slice(0, 5).map(r => <span key={r.emoji}>{r.emoji} {r.count}</span>)}</p>}
      </div>
      {post.image && <img src={post.image} alt="" />}
    </li>)}</ul>
  </section>;
}

export function Screen({ locale }: { locale: Locale }) {
  const p = t[locale];
  const [data, setData] = useState<ScreenData | null>(null);
  const [state, setState] = useState<'loading' | 'login' | 'denied' | 'error' | 'ok'>('loading');
  const [turn, setTurn] = useState(0);
  const [fixed, setFixed] = useState(() => typeof location === 'undefined' ? undefined : VIEWS.find(v => v === new URLSearchParams(location.search).get('vista')));
  useEffect(() => {
    const id = setInterval(() => setTurn(n => n + 1), TURN);
    return () => clearInterval(id);
  }, [fixed]);
  useEffect(() => {
    let gone = false, timer = 0;
    const load = async () => {
      const r = await fetch('/api/screen', { signal: AbortSignal.timeout(8000) }).catch(() => null);
      const next: ScreenData | null = r?.ok ? await r.json().catch(() => null) : null;
      if (gone) return;
      if (next) setData(next);
      // Sin red se queda lo último; sin permiso se quita, porque la sesión ya no vale.
      setState(next ? 'ok' : r?.status === 401 ? 'login' : r?.status === 403 ? 'denied' : 'error');
      timer = window.setTimeout(load, REFRESH);
    };
    load();
    return () => { gone = true; clearTimeout(timer); };
  }, []);

  // Mientras carga, negro: con la cabecera de la web, al abrir la pantalla en la sala se vería un parpadeo.
  if (state === 'loading') return <main id="main" className="cs wf sn"><h1 className="sr-only">{p.title}</h1><p className="sr-only" role="status">{p.loading}</p></main>;
  if (!data || state === 'login' || state === 'denied') return <main id="main" className="cs ac wf dir">
    <SiteHeader locale={locale} page="pantalla" />
    <div className="dir-content"><h1>{p.title}</h1><p role="status">{p[state === 'ok' ? 'error' : state]}</p>
      {state === 'login' && <a className="ac-link" href={href(locale, 'login')}>{p.loginLink}</a>}</div>
    <SiteFooter locale={locale} />
  </main>;

  // Aquí solo se llega en el navegador, con los datos ya cargados.
  const views = viewsOf(data), view = fixed ?? views[turn % views.length];
  const empty = views.includes(view) ? null : { espera: '', llegadas: p.noArrivals, mapa: p.noMap, directo: p.noPosts }[view];

  // Cambia de vista sin recargar, para no volver a montar la sala 3D. El enlace sigue valiendo para copiarlo o abrirlo aparte.
  const go = (to?: View) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); history.replaceState(null, '', e.currentTarget.href); setTurn(0); setFixed(to);
  };

  return <main id="main" className="cs wf sn" data-view={view}>
    <Room />
    <header><TedxMark /><span>Universidad<br />Politécnica Madrid</span></header>
    <div className="sn-view" key={view}>
      {empty ? <section className="sn-low"><h1 className="sn-title">{empty}</h1></section>
        : view === 'llegadas' ? <section className="sn-low"><h1 className="sn-title sn-arrivals"><b>{data.arrived}</b> <span>{p.arrived(data.arrived)}</span></h1></section>
        : view === 'mapa' ? <SchoolMap locale={locale} schools={data.schools} />
        : view === 'directo' ? <Live locale={locale} posts={data.posts} />
        : <Waiting locale={locale} />}
    </div>
    <footer>
      <p>{state === 'error' ? p.offline : 'This independent TEDx event is operated under license from TED.'}</p>
      {/* Para quien monta la pantalla: aparece al pasar el ratón por el pie o con el tabulador. */}
      <nav aria-label={p.title}><a href="./" onClick={go()} aria-current={!fixed || undefined}>{p.rotate}</a>{VIEWS.map(v => <a key={v} href={`?vista=${v}`} onClick={go(v)} aria-current={v === fixed || undefined}>{p.views[v]}</a>)}</nav>
    </footer>
  </main>;
}
