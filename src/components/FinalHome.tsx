import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { event, href, type Locale } from '../data/event';
import { places, program, speakers, type Speaker } from '../data/final';
import { Subscribe } from './ComingSoon';
import { SiteFooter, SiteHeader } from './Site';
import { TedxMark } from './TedxMark';
import type { Explorable, Signs } from './final3d';

// La X de la identidad (la misma del SVG de la coming soon) para las tarjetas de ponentes.
const X = 'M4 4H32L50 34L68 4H96L66 50L96 96H68L50 66L32 96H4L34 50Z';
const NAME: [string, string] = ['Universidad', 'Politécnica Madrid'];

const t = {
  es: {
    nav: { speakers: 'Ponentes', program: 'Programa', where: 'Cómo llegar', partners: 'Partners' }, cta: 'Recibir novedades',
    meta: ['26 de febrero de 2027', 'ETSII, Madrid'], news: 'Recibir novedades', toSpeakers: 'Ponentes',
    step: { label: 'Sala de la Máquina', title: 'Charlas junto a una máquina de vapor de 1832', body: 'Preside el hall de la ETSII. Aquí se desayuna, se hacen las pausas y se habla con los ponentes.', explore: 'Recorrer la sala en 3D' },
    speakers: { title: 'Los primeros en subir al escenario', body: 'Quedan nombres por desvelar.', more: 'Avisadme del siguiente', aud: 'Salón de actos', explore: 'Recorrer', tba: 'Por anunciar' },
    program: { label: 'Programa', draft: 'provisional', title: 'Programa' },
    where: { title: 'Escuela Técnica Superior de Ingenieros Industriales', cta: 'Abrir en el mapa', model: 'Palacio de las Artes y la Industria' },
    explore: { hall: 'Sala de la Máquina', aud: 'Salón de actos', hint: 'Arrastra para mirar · W A S D o flechas para moverte', touch: 'Arrastra para mirar · flechas para moverte', close: 'Cerrar', error: 'Tu navegador no puede mostrar la vista 3D.' },
    signs: { activities: [['Clubes UPM'], ['Simuladores'], ['Robótica y', 'experiencias']], catering: 'Catering' } satisfies Signs,
    draft: 'recreación orientativa',
  },
  en: {
    nav: { speakers: 'Speakers', program: 'Programme', where: 'Getting there', partners: 'Partners' }, cta: 'Get updates',
    meta: ['26 February 2027', 'ETSII, Madrid'], news: 'Get updates', toSpeakers: 'Speakers',
    step: { label: 'Machine Hall', title: 'Talks beside an 1832 steam engine', body: 'It presides over the ETSII hall. Breakfast, breaks and time with the speakers happen here.', explore: 'Explore the hall in 3D' },
    speakers: { title: 'The first to take the stage', body: 'More names are still to be revealed.', more: 'Tell me about the next one', aud: 'Auditorium', explore: 'Explore', tba: 'To be announced' },
    program: { label: 'Programme', draft: 'provisional', title: 'Programme' },
    where: { title: 'Escuela Técnica Superior de Ingenieros Industriales', cta: 'Open in maps', model: 'Palace of Arts and Industry' },
    explore: { hall: 'Machine Hall', aud: 'Auditorium', hint: 'Drag to look around · W A S D or arrow keys to move', touch: 'Drag to look around · arrows to move', close: 'Close', error: 'Your browser cannot show the 3D view.' },
    signs: { activities: [['UPM clubs'], ['Simulators'], ['Robotics and', 'experiences']], catering: 'Catering' } satisfies Signs,
    draft: 'indicative recreation',
  },
};


export function FinalHome({ locale }: { locale: Locale }) {
  const p = t[locale];
  const intro = useRef<HTMLElement>(null), heroCanvas = useRef<HTMLCanvasElement>(null), audCanvas = useRef<HTMLCanvasElement>(null), etsiiCanvas = useRef<HTMLCanvasElement>(null);
  const [step, setStep] = useState<0 | 1 | -1>(0);
  const [explore, setExplore] = useState<Explorable | null>(null);

  // Al llegar con #ponentes (p. ej. «Todos los ponentes» desde una ficha), ir a esa sección: si la página se pinta en el
  // navegador, la sección aún no existía cuando el navegador intentó saltar al ancla.
  useEffect(() => { const el = location.hash && document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }, []);

  // 3D solo en el navegador; si falla (sin WebGL), queda el texto sobre negro.
  useEffect(() => {
    let off: (() => void)[] = [], cancelled = false;
    import('./final3d').then(async ({ calm, mountHero, mountWindow }) => {
      if (cancelled) return;
      if (heroCanvas.current && intro.current) off.push(mountHero(heroCanvas.current, intro.current, setStep));
      // Las otras salas, de una en una y sin estorbar al scroll: construirlas todas al abrir congelaba la página.
      for (const [canvas, which] of [[audCanvas.current, 'aud'], [etsiiCanvas.current, 'etsii']] as const) {
        if (!canvas) continue;
        await calm(canvas); if (cancelled) return;
        off.push(mountWindow(canvas, which, NAME));
      }
    }).catch(() => {});
    return () => { cancelled = true; off.forEach(f => f()); off = []; };
  }, []);

  // Cabecera fija: transparente en la portada, negra al bajar; se esconde al bajar y vuelve al subir; marca la sección actual.
  useEffect(() => {
    const top = document.querySelector<HTMLElement>('.wf .cs-top'), links = [...document.querySelectorAll<HTMLAnchorElement>('.wf .cs-nav a[href^="#"]')];
    const secs = ['ponentes', 'programa', 'lugar'].map(id => document.getElementById(id)!);
    let lastY = scrollY;
    const onScroll = () => {
      const y = scrollY, past = y > (intro.current?.offsetHeight ?? 0) - innerHeight;
      top?.classList.toggle('is-solid', past);
      top?.classList.toggle('is-hidden', past && y > lastY + 4); if (y < lastY - 4) top?.classList.remove('is-hidden'); lastY = y;
      const mid = innerHeight / 2, cur = secs.find(el => { const b = el.getBoundingClientRect(); return b.top <= mid && b.bottom > mid; });
      links.forEach(a => a.toggleAttribute('aria-current', !!cur && a.hash === '#' + cur.id));
    };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    return () => removeEventListener('scroll', onScroll);
  }, []);

  return <main id="main" className="cs wf">
    <SiteHeader locale={locale} page="preview" nav={[['#ponentes', p.nav.speakers], ['#programa', p.nav.program], ['#lugar', p.nav.where], [href(locale, 'partners'), p.nav.partners]]} cta={['#novedades', p.cta]} />

    <section ref={intro} className="wf-intro" aria-labelledby="wf-title">
      <div className="wf-pin">
        <canvas ref={heroCanvas} aria-hidden="true" />
        <div className="wf-shade" />
        <div className={`wf-step${step === 0 ? ' on' : ''}`} inert={step !== 0}>
          <div className="wf-stack">
            <p className="cs-label wf-meta"><span>{p.meta[0]}</span> <span>{p.meta[1]}</span></p>
            <h1 id="wf-title" className="wf-mark"><TedxMark /><span className="sr-only">TEDx</span><span>{NAME.join(' ')}</span></h1>
          </div>
          <div className="wf-btns"><a className="wf-solid" href="#novedades">{p.news}</a><a className="wf-line" href="#ponentes">{p.toSpeakers}</a></div>
        </div>
        <div className={`wf-step${step === 1 ? ' on' : ''}`} inert={step !== 1}>
          <div className="wf-stack"><p className="cs-label">{p.step.label}</p><h2>{p.step.title}</h2><p>{p.step.body}</p></div>
          <button type="button" className="wf-line" onClick={() => setExplore('hall')}>{p.step.explore}</button>
        </div>
      </div>
    </section>

    <section id="ponentes" className="wf-sec" aria-labelledby="wf-sp-title">
      <div className="wf-split">
        <div className="wf-copy"><h2 id="wf-sp-title">{p.speakers.title}</h2><p>{p.speakers.body}</p><a className="wf-line" href="#novedades">{p.speakers.more}</a></div>
        <div className="wf-window">
          <canvas ref={audCanvas} aria-hidden="true" />
          <div className="wf-over"><p>{p.speakers.aud} <i>{p.draft}</i></p><button type="button" className="wf-line" onClick={() => setExplore('aud')}>{p.speakers.explore}</button></div>
        </div>
      </div>
      <ul className="wf-speakers">
        {speakers.map((s, i) => <li key={s.slug || i}><SpeakerCard s={s} locale={locale} tba={p.speakers.tba} /></li>)}
      </ul>
    </section>

    <section id="programa" className="wf-sec" aria-labelledby="wf-pr-title">
      <header className="wf-head"><div><h2 id="wf-pr-title">{p.program.title} <i className="wf-tag">{p.program.draft}</i></h2></div></header>
      <ul className="wf-program">
        {program.map(s => <li key={s.time + s.place} className={s.sub ? 'talk' : s.end ? 'end' : 'aside'}>
          <time>{s.time}</time>
          <div><b>{s.title[locale]}</b>{s.sub && <span>{s.sub[locale]}</span>}</div>
          <small>{places[s.place][locale]}</small>
        </li>)}
      </ul>
    </section>

    <section id="lugar" className="wf-sec" aria-labelledby="wf-wh-title">
      <div className="wf-split">
        <div className="wf-window"><canvas ref={etsiiCanvas} aria-hidden="true" /><div className="wf-over"><p>{p.where.model} <i>{p.draft}</i></p></div></div>
        <div className="wf-copy">
          <h2 id="wf-wh-title">{p.where.title}</h2>
          <address>{event.address.replace(' · Madrid', '')} · 28006 Madrid</address>
          <a className="wf-line" href={event.directions} target="_blank" rel="noreferrer">{p.where.cta} <span aria-hidden="true">↗︎</span></a>
        </div>
      </div>
    </section>

    <div id="novedades"><Subscribe locale={locale} /></div>
    <SiteFooter locale={locale} />
    {explore && <Explore which={explore} locale={locale} onClose={() => setExplore(null)} />}
  </main>;
}

// Tarjeta de ponente: la X roja detrás de la persona. Con ponente, toda la tarjeta enlaza a su página.
export function SpeakerCard({ s, locale, tba }: { s: Speaker; locale: Locale; tba: string }) {
  const inner = <>
    <div className="wf-photo">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={X} /></svg>
      {s.photo ? <img src={s.photo} alt="" width={610} height={720} loading="lazy" style={s.fit && { '--h': `${s.fit[0]}%`, '--t': `${s.fit[1]}%`, '--x': `${-s.fit[2]}%` } as CSSProperties} /> :
        s.name && <svg className="wf-who" viewBox="0 0 100 90" aria-hidden="true"><circle cx="50" cy="30" r="18" /><path d="M10 90c0-24 18-38 40-38s40 14 40 38z" /></svg>}
    </div>
    <h3 className={s.name ? undefined : 'wf-tba'}>{s.name || tba}</h3>
    {s.name && <p>{s.talk?.[locale] ?? s.field?.[locale] ?? s.topic[locale]}</p>}
  </>;
  return s.slug ? <a className="wf-card" href={`${href(locale, 'preview')}ponentes/${s.slug}/`}>{inner}</a> : <div className="wf-card">{inner}</div>;
}

// Recorrido libre a pantalla completa (modal nativo).
function Explore({ which, locale, onClose }: { which: Explorable; locale: Locale; onClose: () => void }) {
  const p = t[locale].explore, dialog = useRef<HTMLDialogElement>(null), stage = useRef<HTMLDivElement>(null);
  const api = useRef<{ press: (k: string, on: boolean) => void; dispose: () => void } | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
    let cancelled = false;
    import('./final3d').then(({ mountExplore }) => {
      if (!cancelled && stage.current) api.current = mountExplore(stage.current, which, NAME, t[locale].signs);
    }).catch(() => setError(true));
    return () => { cancelled = true; api.current?.dispose(); api.current = null; };
  }, [which, locale]);
  const pad = (k: string, label: string) => <button type="button" aria-label={label} onPointerDown={() => api.current?.press(k, true)} onPointerUp={() => api.current?.press(k, false)} onPointerLeave={() => api.current?.press(k, false)}>{label}</button>;
  return <dialog ref={dialog} className="wf-explore" aria-label={p[which]} onClose={onClose}>
    <div ref={stage} className="wf-stage" />
    <header><p><strong>{p[which]}</strong></p><button type="button" className="wf-line" onClick={() => dialog.current?.close()}>{p.close} <span aria-hidden="true">✕</span></button></header>
    <div className="wf-pad" aria-hidden="true"><span />{pad('ArrowUp', '↑')}<span />{pad('ArrowLeft', '←')}{pad('ArrowDown', '↓')}{pad('ArrowRight', '→')}</div>
    <p className="wf-hint">{error ? p.error : <><span className="wf-keys">{p.hint}</span><span className="wf-touch">{p.touch}</span></>}</p>
  </dialog>;
}
