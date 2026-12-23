import { useEffect, useState } from 'react';
import { href, type Locale } from '../data/event';
import { places, program, speakers } from '../data/final';
import { Arrow, SiteFooter, SiteHeader } from './Site';

// Página propia de cada ponente (/es/preview/ponentes/<slug>/): se puede enlazar desde cada anuncio en redes.
// Lo que aún no se sabe (bio, charla, bloque) se muestra como «por anunciar».
const X = 'M4 4H32L50 34L68 4H96L66 50L96 96H68L50 66L32 96H4L34 50Z';

const t = {
  es: {
    nav: { speakers: 'Ponentes', program: 'Programa', where: 'Cómo llegar' }, cta: 'Avisadme de las novedades',
    back: 'Todos los ponentes', talk: 'Charla por anunciar', block: (n: number) => `Bloque ${n}`, noBlock: 'Bloque y hora por anunciar',
    bio: 'Biografía próximamente.', linkedin: 'LinkedIn', missing: 'No encontramos a este ponente.', profile: 'Ver su ficha en el directorio',
  },
  en: {
    nav: { speakers: 'Speakers', program: 'Programme', where: 'Getting there' }, cta: 'Keep me posted',
    back: 'All speakers', talk: 'Talk to be announced', block: (n: number) => `Block ${n}`, noBlock: 'Block and time to be announced',
    bio: 'Biography coming soon.', linkedin: 'LinkedIn', missing: 'We could not find this speaker.', profile: 'See their directory profile',
  },
};

export function SpeakerPage({ locale, slug }: { locale: Locale; slug: string }) {
  const p = t[locale], home = href(locale, 'preview'), s = speakers.find(x => x.slug && x.slug === slug);
  // El enlace a su ficha solo sale si quien mira puede verla: con sesión, con su propia ficha activa y si el ponente también aparece.
  // La página es pública; así no revela a nadie más quién está en el directorio.
  const [listed, setListed] = useState(false);
  useEffect(() => {
    fetch('/api/directory').then(r => r.ok ? r.json() : null).then(d => setListed(!!d?.people?.some((x: { talkSlug: string | null }) => x.talkSlug === slug))).catch(() => {});
  }, [slug]);
  // Hora y sala del bloque: el n-ésimo bloque de charlas del programa.
  const slot = s?.block ? program.filter(x => x.sub)[s.block - 1] : undefined;
  return <main id="main" className="cs wf wf-speaker">
    <SiteHeader locale={locale} page="preview" langPath={`preview/ponentes/${slug}/`} nav={[[`${home}#ponentes`, p.nav.speakers], [`${home}#programa`, p.nav.program], [`${home}#lugar`, p.nav.where]]} cta={[`${home}#novedades`, p.cta]} />
    <section className="wf-sec wf-person">
      <a className="wf-back" href={`${home}#ponentes`}><Arrow to="left" /> {p.back}</a>
      {!s ? <p>{p.missing}</p> : <div className="wf-split">
        <div className="wf-photo wf-photo-lg">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={X} /></svg>
          {s.photo ? <img src={s.photo} alt={s.name} width={610} height={720} /> :
            <svg className="wf-who" viewBox="0 0 100 90" aria-hidden="true"><circle cx="50" cy="30" r="18" /><path d="M10 90c0-24 18-38 40-38s40 14 40 38z" /></svg>}
        </div>
        <div className="wf-copy">
          <h1>{s.name}</h1>
          <p className="wf-talk">{s.talk?.[locale] ?? p.talk}</p>
          <p className="wf-when">{slot && s.block ? `${p.block(s.block)} · ${slot.time} · ${places[slot.place][locale]}` : p.noBlock}</p>
          {(s.bio?.[locale] ?? p.bio).split('\n\n').map(x => <p key={x}>{x}</p>)}
          {s.linkedin && <a className="wf-line" href={s.linkedin} target="_blank" rel="noreferrer">{p.linkedin} <span aria-hidden="true"><Arrow /></span></a>}
          {listed && <a className="wf-line" href={`${href(locale, 'directorio')}#charla-${slug}`}>{p.profile} <span aria-hidden="true"><Arrow to="right" /></span></a>}
        </div>
      </div>}
    </section>
    <SiteFooter locale={locale} />
  </main>;
}
