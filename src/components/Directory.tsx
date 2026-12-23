import { useEffect, useMemo, useRef, useState } from 'react';
import { INTERESTS, ROLE_LABELS, SCHOOLS, type Interest, type PublicProfile, type School } from '../data/directory';
import { href, type Locale } from '../data/event';
import { DirectoryCard } from './DirectoryCard';
import { DirectoryGraph, sharedInterests } from './DirectoryGraph';
import { SiteFooter, SiteHeader } from './Site';

const t = {
  es: {
    title: 'Directorio de participantes',
    loading: 'Cargando el directorio…',
    login: 'Entra en tu cuenta para acceder al directorio.',
    loginLink: 'Entrar',
    hidden: 'Para ver las fichas de otras personas, activa la tuya en Mi cuenta. Puedes ocultarla cuando quieras.',
    accountLink: 'Mi cuenta',
    edit: 'Editar mi ficha',
    search: 'Buscar',
    map: 'Mapa',
    name: 'Buscar por nombre',
    error: 'No se ha podido cargar el directorio. Vuelve a cargar la página para intentarlo de nuevo.',
    school: 'Escuela',
    allSchools: 'Todas las escuelas',
    interest: 'Interés',
    allInterests: 'Todos los intereses',
    results: 'Participantes',
    order: 'Primero, quienes comparten más intereses contigo. En blanco, los que tenéis en común.',
    count: (n: number) => n === 1 ? '1 participante' : `${n} participantes`,
    empty: 'No hay participantes que coincidan con la búsqueda.',
    emptyDirectory: 'Todavía no hay fichas en el directorio.',
    clear: 'Quitar filtros',
    more: 'Ver más participantes',
    shown: (n: number, total: number) => `Se muestran ${n} de ${total}.`,
  },
  en: {
    title: 'Participant directory',
    loading: 'Loading the directory…',
    login: 'Sign in to access the directory.',
    loginLink: 'Sign in',
    hidden: 'To see other people’s profiles, make yours visible in My account. You can hide it at any time.',
    accountLink: 'My account',
    edit: 'Edit my profile',
    search: 'Search',
    map: 'Map',
    name: 'Search by name',
    error: 'The directory could not be loaded. Reload the page to try again.',
    school: 'School',
    allSchools: 'All schools',
    interest: 'Interest',
    allInterests: 'All interests',
    results: 'Participants',
    order: 'People who share the most interests with you come first. The ones you have in common are in white.',
    count: (n: number) => n === 1 ? '1 participant' : `${n} participants`,
    empty: 'No participants match your search.',
    emptyDirectory: 'There are no profiles in the directory yet.',
    clear: 'Clear filters',
    more: 'Show more participants',
    shown: (n: number, total: number) => `Showing ${n} of ${total}.`,
  },
};

const PAGE = 24; // fichas que se añaden cada vez

type DirectoryState = 'loading' | 'login' | 'hidden' | 'error' | PublicProfile[];

export function isProfile(value: unknown): value is PublicProfile {
  if (!value || typeof value !== 'object') return false;
  const person = value as Record<string, unknown>;
  return ['id', 'name', 'occupation'].every(key => typeof person[key] === 'string')
    && ['affiliation', 'company', 'bio', 'talkSlug'].every(key => person[key] === null || typeof person[key] === 'string')
    && (person.roleLabel === null || typeof person.roleLabel === 'string' && Object.hasOwn(ROLE_LABELS, person.roleLabel))
    && typeof person.school === 'string' && Object.hasOwn(SCHOOLS, person.school)
    && Array.isArray(person.interests)
    && person.interests.every(interest => typeof interest === 'string' && Object.hasOwn(INTERESTS, interest));
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Filtra y ordena: primero la ficha propia y después por intereses en común (a igualdad, el orden de la API: por nombre).
export function findPeople(people: PublicProfile[], me: PublicProfile | undefined, filters: { name: string; school: string; interest: string }) {
  const name = plain(filters.name.trim());
  const affinity = (person: PublicProfile) => !me ? 0 : person === me ? Infinity : sharedInterests(me, person).length;
  return people.filter(person => plain(person.name).includes(name)
    && (!filters.school || person.school === filters.school)
    && (!filters.interest || person.interests.includes(filters.interest as Interest))
  ).sort((a, b) => affinity(a) === affinity(b) ? 0 : affinity(b) - affinity(a));
}

export function Directory({ locale }: { locale: Locale }) {
  const p = t[locale];
  const [state, setState] = useState<DirectoryState>('loading');
  const [myId, setMyId] = useState<unknown>(null);
  const [name, setName] = useState('');
  const [school, setSchool] = useState('');
  const [interest, setInterest] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const statusRef = useRef<HTMLParagraphElement>(null);
  // Cualquier cambio en los filtros vuelve a la primera tanda.
  const filter = (set: (value: string) => void) => (e: { currentTarget: { value: string } }) => { set(e.currentTarget.value); setLimit(PAGE); };
  const clear = () => { setName(''); setSchool(''); setInterest(''); setLimit(PAGE); statusRef.current?.focus(); };
  const me = Array.isArray(state) ? state.find(person => person.id === myId) : undefined;
  // Misma lista mientras no cambien los filtros: el mapa conserva así el zoom al pulsar «Ver más».
  const matches = useMemo(() => Array.isArray(state) ? findPeople(state, me, { name, school, interest }) : [], [state, me, name, school, interest]);
  const status = Array.isArray(state)
    ? matches.length ? p.count(matches.length) : state.length ? p.empty : p.emptyDirectory
    : p[state];

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await fetch('/api/directory', { signal: controller.signal, cache: 'no-store' });
      if (response.status === 401) return 'login';
      if (response.status === 403 && (await response.json())?.error === 'NOT_VISIBLE') return 'hidden';
      if (!response.ok) return 'error';
      const data = await response.json();
      const people: unknown = data?.people;
      if (!controller.signal.aborted) setMyId(data?.me);
      return Array.isArray(people) ? people.filter(isProfile) : 'error';
    }
    load().then(result => {
      if (!controller.signal.aborted) setState(result);
    }).catch(() => {
      if (!controller.signal.aborted) setState('error');
    });
    return () => controller.abort();
  }, []);

  // Desde la página de una charla se llega con #charla-<slug>: la ficha aparece después de cargar, quizá más allá de la primera tanda.
  useEffect(() => {
    if (!Array.isArray(state) || !location.hash.startsWith('#charla-')) return;
    const card = document.getElementById(location.hash.slice(1));
    if (card) card.focus(); else if (limit < state.length) setLimit(state.length);
  }, [state, limit]);

  return <main id="main" className="cs ac wf dir">
    <SiteHeader locale={locale} page="directorio" nav={matches.length > 0 ? [['#buscar', p.search], ['#mapa', p.map], ['#participantes', p.results]] : undefined} />
    <div className="dir-content">
      <div className="dir-head">
        <h1>{p.title}</h1>
        {Array.isArray(state) && <a className="wf-line" href={href(locale, 'cuenta')}>{p.edit}</a>}
      </div>
      {Array.isArray(state) && state.length > 0 && <div id="buscar" className="dir-filters">
        <label>
          {p.name}
          <input type="search" autoComplete="off" value={name} onChange={filter(setName)} />
        </label>
        <label>
          {p.school}
          <select value={school} onChange={filter(setSchool)}>
            <option value="">{p.allSchools}</option>
            {(Object.keys(SCHOOLS) as School[]).map(key => <option key={key} value={key}>{SCHOOLS[key][locale]}</option>)}
          </select>
        </label>
        <label>
          {p.interest}
          <select value={interest} onChange={filter(setInterest)}>
            <option value="">{p.allInterests}</option>
            {(Object.keys(INTERESTS) as Interest[]).map(key => <option key={key} value={key}>{INTERESTS[key][locale]}</option>)}
          </select>
        </label>
      </div>}
      <div className="dir-status">
        <p ref={statusRef} tabIndex={-1} className="dir-muted" role="status">{status}</p>
        {(name || school || interest) && <button type="button" className="wf-line" onClick={clear}>{p.clear}</button>}
      </div>
      {state === 'login' && <a className="wf-line" href={href(locale, 'login')}>{p.loginLink}</a>}
      {state === 'hidden' && <a className="wf-line" href={href(locale, 'cuenta')}>{p.accountLink}</a>}
      {matches.length > 0 && <>
        <DirectoryGraph locale={locale} people={matches} me={me} />
        <section id="participantes" className="dir-results" aria-labelledby="dir-results-title">
          <header className="wf-head"><h2 id="dir-results-title">{p.results}</h2>{me && <p>{p.order}</p>}</header>
          <ul className="dir-profiles" role="list">
            {matches.slice(0, limit).map(person => <li key={person.id} data-affine={me && person !== me && sharedInterests(me, person).length > 0 || undefined}><DirectoryCard person={person} me={me} locale={locale} /></li>)}
          </ul>
          {matches.length > limit && <div className="dir-more-people">
            <p className="dir-muted">{p.shown(limit, matches.length)}</p>
            <button type="button" className="wf-line" onClick={() => setLimit(limit + PAGE)}>{p.more}</button>
          </div>}
        </section>
      </>}
    </div>
    <SiteFooter locale={locale} />
  </main>;
}
