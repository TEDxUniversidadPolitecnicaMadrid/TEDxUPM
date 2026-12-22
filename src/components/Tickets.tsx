import { event, href, type Locale } from '../data/event';
import { Subscribe } from './ComingSoon';
import { SiteFooter, SiteHeader } from './Site';

const X = 'M4 4H32L50 34L68 4H96L66 50L96 96H68L50 66L32 96H4L34 50Z';

const t = {
  es: {
    title: 'Entradas', when: '26 de febrero de 2027, de 09:00 a 19:30 (horario provisional)', soon: 'La venta aún no está abierta.', news: 'Avisadme de las novedades', terms: 'Condiciones de contratación',
    general: 'Entrada general', upm: 'Miembros de la UPM', price: (n: number) => `${n} €`,
    tax: 'Precios por persona para la jornada completa, IVA incluido.',
  },
  en: {
    title: 'Tickets', when: '26 February 2027, 09:00 to 19:30 (provisional times)', soon: 'Tickets are not on sale yet.', news: 'Keep me posted', terms: 'Terms of sale',
    general: 'General admission', upm: 'UPM members', price: (n: number) => `€${n}`,
    tax: 'Prices per person for the full day, VAT included.',
  },
};

// Comparte el lenguaje de /preview (.wf), pero no enlaza a ella: sigue sin publicarse.
export function Tickets({ locale }: { locale: Locale }) {
  const p = t[locale];

  return <main id="main" className="cs wf wf-tickets">
    <SiteHeader locale={locale} page="entradas" cta={['#novedades', p.news]} />

    <section className="wf-sec tk-top" aria-labelledby="tk-title">
      <header className="tk-head">
        <div><h1 id="tk-title">{p.title}</h1><p>{p.when}<br />ETSII, {event.address.replace(' · ', ', ')}<br />{p.soon}</p></div>
        <div className="wf-btns"><a className="wf-solid" href="#novedades">{p.news}</a><a className="wf-line" href={href(locale, 'condiciones')}>{p.terms}</a></div>
      </header>
      {/* Sin venta abierta, cada entrada lleva al alta de novedades; con el TPV, a la compra. */}
      <ul className="tk-list">
        {(['general', 'upm'] as const).map(kind => <li key={kind}><a className={`tk tk-${kind}`} href="#novedades">
          <div className="tk-body">
            <svg viewBox="0 0 100 100" aria-hidden="true"><path d={X} /></svg>
            <div><h2>{p[kind]}</h2><span className="tk-go">{p.news}</span></div>
            <p>{p.price(event.tickets[kind])}</p>
          </div>
          <div className="tk-stub" aria-hidden="true"><b>26.02.2027</b><span>ETSII · Madrid</span></div>
        </a></li>)}
      </ul>
      <p className="tk-tax">{p.tax}</p>
    </section>

    <div id="novedades"><Subscribe locale={locale} /></div>
    <SiteFooter locale={locale} />
  </main>;
}
