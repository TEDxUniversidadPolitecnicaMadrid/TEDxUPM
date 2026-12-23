import { useEffect, useState } from 'react';
import { INTERESTS, ROLE_LABELS, SCHOOLS, type Interest, type PublicProfile, type School } from '../data/directory';
import { href, type Locale } from '../data/event';
import { DirectoryCard } from './DirectoryCard';
import { DirectoryGraph } from './DirectoryGraph';
import { SiteFooter, SiteHeader } from './Site';

const t = {
  es: {
    title: 'Directorio de participantes',
    loading: 'Cargando el directorio…',
    login: 'Entra en tu cuenta para acceder al directorio.',
    loginLink: 'Entrar',
    hidden: 'Para ver las fichas de otras personas, activa la tuya en Mi cuenta. Puedes ocultarla cuando quieras.',
    accountLink: 'Mi cuenta',
    error: 'No se ha podido cargar el directorio. Vuelve a cargar la página para intentarlo de nuevo.',
    school: 'Escuela',
    allSchools: 'Todas las escuelas',
    interest: 'Interés',
    allInterests: 'Todos los intereses',
    results: 'Participantes',
    count: (n: number) => n === 1 ? '1 participante' : `${n} participantes`,
    empty: 'No hay participantes que coincidan con los filtros.',
    emptyDirectory: 'Todavía no hay fichas en el directorio.',
    pickSchool: 'Elige una escuela para ver el mapa.',
  },
  en: {
    title: 'Participant directory',
    loading: 'Loading the directory…',
    login: 'Sign in to access the directory.',
    loginLink: 'Sign in',
    hidden: 'To see other people’s profiles, make yours visible in My account. You can hide it at any time.',
    accountLink: 'My account',
    error: 'The directory could not be loaded. Reload the page to try again.',
    school: 'School',
    allSchools: 'All schools',
    interest: 'Interest',
    allInterests: 'All interests',
    results: 'Participants',
    count: (n: number) => n === 1 ? '1 participant' : `${n} participants`,
    empty: 'No participants match the filters.',
    emptyDirectory: 'There are no profiles in the directory yet.',
    pickSchool: 'Choose a school to see the map.',
  },
};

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

export function Directory({ locale }: { locale: Locale }) {
  const p = t[locale];
  const [state, setState] = useState<DirectoryState>('loading');
  const [school, setSchool] = useState('');
  const [interest, setInterest] = useState('');
  const matches = Array.isArray(state) ? state.filter(person =>
    (!school || person.school === school) && (!interest || person.interests.includes(interest as Interest))
  ) : [];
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
      const people: unknown = (await response.json())?.people;
      return Array.isArray(people) ? people.filter(isProfile) : 'error';
    }
    load().then(result => {
      if (!controller.signal.aborted) setState(result);
    }).catch(() => {
      if (!controller.signal.aborted) setState('error');
    });
    return () => controller.abort();
  }, []);

  // Desde la página de una charla se llega con #charla-<slug>: la ficha aparece después de cargar, así que el salto se hace aquí.
  useEffect(() => {
    if (Array.isArray(state) && location.hash.startsWith('#charla-')) document.getElementById(location.hash.slice(1))?.focus();
  }, [state]);

  return <main id="main" className="cs ac dir">
    <SiteHeader locale={locale} page="directorio" />
    <div className="dir-content">
      <h1>{p.title}</h1>
      {Array.isArray(state) && state.length > 0 && <div className="dir-filters">
        <label>
          {p.school}
          <select value={school} onChange={e => setSchool(e.currentTarget.value)}>
            <option value="">{p.allSchools}</option>
            {(Object.keys(SCHOOLS) as School[]).map(key => <option key={key} value={key}>{SCHOOLS[key][locale]}</option>)}
          </select>
        </label>
        <label>
          {p.interest}
          <select value={interest} onChange={e => setInterest(e.currentTarget.value)}>
            <option value="">{p.allInterests}</option>
            {(Object.keys(INTERESTS) as Interest[]).map(key => <option key={key} value={key}>{INTERESTS[key][locale]}</option>)}
          </select>
        </label>
      </div>}
      <p className="dir-muted" role="status">{status}</p>
      {state === 'login' && <a className="ac-link" href={href(locale, 'login')}>{p.loginLink}</a>}
      {state === 'hidden' && <a className="ac-link" href={href(locale, 'cuenta')}>{p.accountLink}</a>}
      {matches.length > 0 && <>
        {/* ponytail: con más de 60 nodos el mapa no se lee en móvil; por encima pide una escuela. Si hace falta, zoom/paginado. */}
        {matches.length <= 60 || school
          ? <DirectoryGraph key={`${school}:${interest}`} locale={locale} people={matches} />
          : <p className="dir-muted">{p.pickSchool}</p>}
        <section className="dir-results" aria-labelledby="dir-results-title">
          <h2 id="dir-results-title">{p.results}</h2>
          <ul className="dir-profiles" role="list">
            {matches.map(person => <li key={person.id}><DirectoryCard person={person} locale={locale} /></li>)}
          </ul>
        </section>
      </>}
    </div>
    <SiteFooter locale={locale} />
  </main>;
}
