import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { event, href, type Locale } from '../data/event';
import { places, program, speakers, type Speaker } from '../data/final';
import { Subscribe } from './ComingSoon';
import { Arrow, SiteFooter, SiteHeader } from './Site';
import { TedxMark } from './TedxMark';
import type { Explorable, Signs } from './final3d';

// La X de la identidad (la misma del SVG de la coming soon) para las tarjetas de ponentes.
const X = 'M4 4H32L50 34L68 4H96L66 50L96 96H68L50 66L32 96H4L34 50Z';
const NAME: [string, string] = ['Universidad', 'Politécnica Madrid'];

const t = {
  es: {
    nav: { speakers: 'Ponentes', program: 'Programa', where: 'Cómo llegar' }, cta: 'Avisadme de las novedades',
    meta: ['26 de febrero de 2027', 'ETSII, Madrid'], what: 'La UPM tiene mucho que contar', toSpeakers: 'Ver ponentes',
    step: { title: 'Las charlas siguen en la Sala de la Máquina', body: 'Habla con los ponentes, conoce a otros asistentes y aprende de las empresas y los clubes de la UPM en sus stands. Todo alrededor de una máquina de vapor de 1832.', explore: 'Recorrer la sala en 3D' },
    speakers: { title: 'Ellos ya tienen algo que contar', body: 'Más por confirmar', more: 'Avisadme del siguiente', explore: 'Recorrer el salón en 3D', tba: 'Por anunciar' },
    program: { label: 'Programa', draft: 'provisional', title: 'Programa' },
    where: { title: 'Escuela Técnica Superior de Ingenieros Industriales', cta: 'Abrir en el mapa' },
    explore: { hall: 'Sala de la Máquina', aud: 'Salón de actos', hint: 'Arrastra para mirar · WASD o flechas para moverte', touch: 'Arrastra para mirar · flechas para moverte', pad: { up: 'Avanzar', left: 'Girar a la izquierda', down: 'Retroceder', right: 'Girar a la derecha' }, close: 'Cerrar', error: 'Tu navegador no puede mostrar la vista 3D.' },
    signs: { activities: [['Clubes UPM'], ['Simuladores'], ['Robótica y', 'experiencias']], catering: 'Catering' } satisfies Signs,
  },
  en: {
    nav: { speakers: 'Speakers', program: 'Programme', where: 'Getting there' }, cta: 'Keep me posted',
    meta: ['26 February 2027', 'ETSII, Madrid'], what: 'UPM has a lot to say', toSpeakers: 'See the speakers',
    step: { title: 'The talks carry on in the Machine Hall', body: 'Talk to the speakers, meet other attendees and learn from companies and UPM clubs at their stands. All around an 1832 steam engine.', explore: 'Explore the hall in 3D' },
    speakers: { title: 'They already have something to say', body: 'More to be confirmed', more: 'Tell me about the next one', explore: 'Explore the auditorium in 3D', tba: 'To be announced' },
    program: { label: 'Programme', draft: 'provisional', title: 'Programme' },
    where: { title: 'Escuela Técnica Superior de Ingenieros Industriales', cta: 'Open in maps' },
    explore: { hall: 'Machine Hall', aud: 'Auditorium', hint: 'Drag to look around · WASD or arrow keys to move', touch: 'Drag to look around · arrows to move', pad: { up: 'Move forward', left: 'Turn left', down: 'Move back', right: 'Turn right' }, close: 'Close', error: 'Your browser cannot show the 3D view.' },
    signs: { activities: [['UPM clubs'], ['Simulators'], ['Robotics and', 'experiences']], catering: 'Catering' } satisfies Signs,
  },
};


export function FinalHome({ locale }: { locale: Locale }) {
  const p = t[locale];
  const intro = useRef<HTMLElement>(null), heroCanvas = useRef<HTMLCanvasElement>(null), etsiiCanvas = useRef<HTMLCanvasElement>(null);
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
      const keep = (f: () => void) => { if (cancelled) f(); else off.push(f); }; // si la página se cerró mientras se montaba, se libera al momento
      if (heroCanvas.current && intro.current) keep(await mountHero(heroCanvas.current, intro.current, setStep));
      // La ETSII, después y sin estorbar al scroll: construirla al abrir congelaba la página.
      if (!etsiiCanvas.current) return;
      await calm(etsiiCanvas.current); if (cancelled || !etsiiCanvas.current) return;
      keep(await mountWindow(etsiiCanvas.current));
    }).catch(() => {});
    return () => { cancelled = true; off.forEach(f => f()); off = []; };
  }, []);

  // Cabecera fija: transparente en la portada, negra al bajar; se esconde al bajar y vuelve al subir; marca la sección actual.
  useEffect(() => {
    const top = document.querySelector<HTMLElement>('.wf .cs-top'), links = [...document.querySelectorAll<HTMLAnchorElement>('.wf .cs-nav a[href^="#"]')];
    const secs = ['ponentes', 'programa', 'lugar'].map(id => document.getElementById(id)!);
    const touch = matchMedia('(hover: none)').matches, cards = [...document.querySelectorAll('.wf-speakers .wf-card')];
    let lastY = scrollY;
    const onScroll = () => {
      const y = scrollY, past = y > (intro.current?.offsetHeight ?? 0) - innerHeight;
      top?.classList.toggle('is-solid', past);
      top?.classList.toggle('is-hidden', past && y > lastY + 4); if (y < lastY - 4) top?.classList.remove('is-hidden'); lastY = y;
      const mid = innerHeight / 2, cur = secs.find(el => { const b = el.getBoundingClientRect(); return b.top <= mid && b.bottom > mid; });
      if (touch) { // sin ratón, la X se enciende al pasar por el centro de la pantalla: una cada vez, en orden
        const b = cards[0].closest('ul')!.getBoundingClientRect(), on = Math.floor((mid - b.top) / b.height * cards.length);
        cards.forEach((c, i) => c.classList.toggle('on', i === on));
      }
      links.forEach(a => { if (cur && a.hash === '#' + cur.id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    return () => removeEventListener('scroll', onScroll);
  }, []);

  return <main id="main" className="cs wf">
    <SiteHeader locale={locale} page="preview" nav={[['#ponentes', p.nav.speakers], ['#programa', p.nav.program], ['#lugar', p.nav.where]]} cta={['#novedades', p.cta]} />

    <section ref={intro} className="wf-intro" aria-labelledby="wf-title">
      <div className="wf-pin">
        <canvas ref={heroCanvas} aria-hidden="true" />
        <div className="wf-shade" />
        <div className={`wf-step${step === 0 ? ' on' : ''}`} inert={step !== 0}>
          <div className="wf-stack">
            <p className="wf-date"><time dateTime={event.date}><span className="sr-only">{p.meta[0]}</span><b aria-hidden="true">26.02.2027</b></time><span>{p.meta[1]}</span></p>
            <h1 id="wf-title" className="wf-mark"><TedxMark /><span className="sr-only">TEDx</span><span>{NAME.join(' ')}</span></h1>
            <p>{p.what}</p>
          </div>
          <div className="wf-btns"><a className="wf-solid" href="#novedades">{p.cta}</a><a className="wf-line" href="#ponentes">{p.toSpeakers}</a></div>
        </div>
        <div className={`wf-step${step === 1 ? ' on' : ''}`} inert={step !== 1}>
          <div className="wf-stack"><h2>{p.step.title}</h2><p>{p.step.body}</p></div>
          <button type="button" className="wf-line" onClick={() => setExplore('hall')}>{p.step.explore}</button>
        </div>
      </div>
    </section>

    <section id="ponentes" className="wf-sec" aria-labelledby="wf-sp-title">
      <div className="wf-head"><h2 id="wf-sp-title">{p.speakers.title}</h2></div>
      <ul className="wf-speakers">
        {speakers.map((s, i) => <li key={s.slug || i}><SpeakerCard s={s} locale={locale} tba={p.speakers.tba} /></li>)}
        <li><a className="wf-card wf-next" href="#novedades"><div className="wf-photo"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={X} /></svg></div><h3>{p.speakers.body}</h3><p>{p.speakers.more}</p></a></li>
      </ul>
    </section>

    <section id="programa" className="wf-sec" aria-labelledby="wf-pr-title">
      <header className="wf-head"><div><h2 id="wf-pr-title">{p.program.title} <i className="wf-tag">{p.program.draft}</i></h2></div><button type="button" className="wf-line" onClick={() => setExplore('aud')}>{p.speakers.explore}</button></header>
      <ol className="wf-day">
        {program.map((s, i) => {
          const [from, to] = s.time.split(' – '), at = (h: string) => (+h.slice(0, 2) * 60 + +h.slice(3) - 540) / 15, start = at(from), len = at(to) - start, next = program[i + 1];
          const low = !!s.sub || s.end || (len < 2 && next && !next.sub); // charlas debajo de la barra; pausas encima, salvo si no caben seguidas
          return <li key={s.time} className={s.sub ? 'talk' : s.end ? 'end' : len < 2 ? 'short' : undefined} style={{ '--at': start + 1, '--len': len, '--room': len < 2 ? 5 : len, '--row': low ? 3 : 1, '--align': low ? 'start' : 'end' } as React.CSSProperties}>
            <div><time>{from}</time>{s.sub && <span>{s.sub[locale]}</span>}<b>{s.title[locale]}</b><small>{places[s.place][locale]}</small></div>
          </li>;
        })}
      </ol>
    </section>

    <section id="lugar" className="wf-sec" aria-labelledby="wf-wh-title">
      <div className="wf-split">
        <div className="wf-window"><canvas ref={etsiiCanvas} aria-hidden="true" /></div>
        <div className="wf-copy">
          <h2 id="wf-wh-title">{p.where.title}</h2>
          <address><a className="wf-addr" href={event.directions} target="_blank" rel="noreferrer"><span className="sr-only">{p.where.cta}: </span>{event.address.replace(' · Madrid', '')} · 28006 Madrid <span aria-hidden="true"><Arrow /></span></a></address>
        </div>
      </div>
    </section>

    <div id="novedades"><Subscribe locale={locale} /></div>
    <SiteFooter locale={locale} />
    {explore && <Explore which={explore} locale={locale} onClose={() => setExplore(null)} />}
  </main>;
}

// Tarjeta de ponente: la X roja detrás de la persona, sin recuadro. Con ponente, toda la tarjeta enlaza a su página.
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
    import('./final3d').then(async ({ mountExplore, warm }) => {
      await warm('tiles', 'granite', 'plaster', 'wood', 'fabric', 'carpet');
      if (!cancelled && stage.current) api.current = mountExplore(stage.current, which, NAME, t[locale].signs);
    }).catch(() => setError(true));
    return () => { cancelled = true; api.current?.dispose(); api.current = null; };
  }, [which, locale]);
  // Con teclado, Enter o espacio mantienen el movimiento como el dedo.
  const pad = (k: string, to: 'up' | 'left' | 'down' | 'right') => <button type="button" aria-label={p.pad[to]} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') api.current?.press(k, true); }} onKeyUp={() => api.current?.press(k, false)} onBlur={() => api.current?.press(k, false)} onPointerDown={() => api.current?.press(k, true)} onPointerUp={() => api.current?.press(k, false)} onPointerLeave={() => api.current?.press(k, false)}><Arrow to={to} /></button>;
  return <dialog ref={dialog} className="wf-explore" aria-label={p[which]} onClose={onClose}>
    <div ref={stage} className="wf-stage" />
    <header><p><strong>{p[which]}</strong></p><button type="button" className="wf-line" onClick={() => dialog.current?.close()}>{p.close}</button></header>
    <div className="wf-pad"><span />{pad('ArrowUp', 'up')}<span />{pad('ArrowLeft', 'left')}{pad('ArrowDown', 'down')}{pad('ArrowRight', 'right')}</div>
    <p className="wf-hint">{error ? p.error : <><span className="wf-keys">{p.hint}</span><span className="wf-touch">{p.touch}</span></>}</p>
  </dialog>;
}
