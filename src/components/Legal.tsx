import { Fragment } from 'react';
import { event, type Locale } from '../data/event';
import { SiteFooter, SiteHeader } from './Site';

type LegalPage = 'condiciones' | 'aviso-legal';

// Titular del TPV. Va en variables de entorno porque el repositorio es público; al compilar acaban en el HTML.
const env = import.meta.env;
const owner = { name: env.VITE_LEGAL_NAME, nif: env.VITE_LEGAL_NIF, address: env.VITE_LEGAL_ADDRESS };

const t = {
  es: {
    condiciones: {
      title: 'Condiciones de contratación',
      sections: [
        ['Quién vende', `Las entradas de ${event.name} las vende el titular identificado en el aviso legal.`],
        ['Qué se contrata', 'Una entrada da acceso a una persona a la jornada completa del 26 de febrero de 2027. Los precios y tipos de entrada están en la página de entradas e incluyen el IVA.', '[PENDIENTE: definir quién cuenta como miembro de la UPM y cómo se acredita.]'],
        ['Compra y pago', 'Solo se puede comprar una entrada por dirección de correo. El pago se hace con tarjeta en la página segura del proveedor de pago; esta web no recibe ni guarda los datos de la tarjeta.', '[PENDIENTE: indicar la entidad del TPV virtual cuando se apruebe el alta.]'],
        ['Entrega', 'La entrada se envía al correo indicado en la compra.'],
        ['Cancelaciones y devoluciones', '[PENDIENTE: definir la política de devoluciones, tanto si cancela el asistente como si se cancela, aplaza o cambia el evento.]'],
        ['Reclamaciones', `Puedes escribir a ${event.email}.`],
      ],
    },
    'aviso-legal': {
      title: 'Aviso legal', owner: 'Titular', name: 'Nombre', nif: 'DNI/NIF', address: 'Domicilio', email: 'Correo',
      missing: '[PENDIENTE]',
      purpose: 'Objeto', about: `Esta web informa sobre ${event.name}, que se celebra el 26 de febrero de 2027 en la ETSII (Universidad Politécnica de Madrid), y sobre la venta de sus entradas.`,
      licence: 'Es un evento TEDx independiente, organizado con licencia de TED.',
    },
  },
  en: {
    condiciones: {
      title: 'Terms of sale',
      sections: [
        ['Seller', `Tickets for ${event.name} are sold by the owner identified in the legal notice.`],
        ['What you are buying', 'A ticket admits one person to the full day on 26 February 2027. Prices and ticket types are listed on the tickets page and include VAT.', '[PENDING: define who counts as a UPM member and what proof is required.]'],
        ['Purchase and payment', 'You can buy only one ticket per email address. You pay by card on the payment provider’s secure page; this website does not receive or store card details.', '[PENDING: name the payment provider once the virtual card terminal is approved.]'],
        ['Delivery', 'The ticket is sent to the email address given at purchase.'],
        ['Cancellations and refunds', '[PENDING: define the refund policy, both for cancellations by attendees and for cancellation, postponement or changes to the event.]'],
        ['Complaints', `You can write to ${event.email}.`],
      ],
    },
    'aviso-legal': {
      title: 'Legal notice', owner: 'Owner', name: 'Name', nif: 'Tax ID (DNI/NIF)', address: 'Address', email: 'Email',
      missing: '[PENDING]',
      purpose: 'Purpose', about: `This website provides information about ${event.name}, taking place on 26 February 2027 at ETSII (Universidad Politécnica de Madrid), and about its ticket sales.`,
      licence: 'It is an independent TEDx event, organised under license from TED.',
    },
  },
};

export function Legal({ locale, page }: { locale: Locale; page: LegalPage }) {
  const { condiciones: c, 'aviso-legal': a } = t[locale];
  return <main id="main" className="cs ac">
    <SiteHeader locale={locale} page={page} />
    <section className="cs-sub ac-policy" aria-labelledby="legal-title">
      <h1 id="legal-title">{t[locale][page].title}</h1>
      {page === 'condiciones' && c.sections.map(([title, ...body]) => <Fragment key={title}>
        <h2>{title}</h2>
        {body.map(text => <p key={text}>{text}</p>)}
      </Fragment>)}
      {page === 'aviso-legal' && <>
        <h2>{a.owner}</h2>
        <dl className="ac-data">
          <div><dt>{a.name}</dt><dd>{owner.name || a.missing}</dd></div>
          <div><dt>{a.nif}</dt><dd>{owner.nif || a.missing}</dd></div>
          <div><dt>{a.address}</dt><dd>{owner.address || a.missing}</dd></div>
          <div><dt>{a.email}</dt><dd>{event.email}</dd></div>
        </dl>
        <h2>{a.purpose}</h2>
        <p>{a.about}</p>
        <p>{a.licence}</p>
      </>}
    </section>
    <SiteFooter locale={locale} />
  </main>;
}
