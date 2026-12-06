import { event, type Locale } from '../data/event';
import { SiteFooter, SiteHeader } from './Site';

const t = {
  es: {
    title: 'Política de privacidad',
    controller: `${event.name} trata los datos de la cuenta del evento y del boletín. Puedes escribirnos a`,
    purposes: 'Cuenta y boletín',
    account: 'Usamos tu correo y tu nombre, si consta, para gestionar tu cuenta invitada y enviarte el código de acceso. La sesión registra tu dirección IP y los datos de tu navegador (user-agent). También usamos la IP temporalmente para limitar intentos.',
    accountBasis: '[PENDIENTE: confirmar la base jurídica aplicable a la cuenta por invitación y al límite de intentos.]',
    newsletter: 'Con tu consentimiento, usamos tu correo para enviarte un enlace de confirmación y, una vez que confirmes, novedades sobre el evento. Registramos cuándo consentiste y qué versión del texto aceptaste.',
    providers: 'Proveedores y transferencias',
    processors: 'Vercel aloja la web, Neon presta el servicio de base de datos y Resend envía los correos.',
    arrangements: '[PENDIENTE: verificar los contratos de encargo, las regiones de tratamiento y si hay transferencias internacionales. Si las hay, indicar destinos, garantías y cómo obtener una copia.]',
    retention: 'Conservación',
    periods: 'Conservamos la suscripción confirmada hasta que solicites la baja. El enlace de confirmación caduca a las 48 horas.',
    retentionPending: '[PENDIENTE: confirmar los plazos de conservación de cuentas, sesiones, datos de control de intentos, altas sin confirmar y copias de seguridad.]',
    rights: 'Tus derechos',
    exercise: 'Puedes solicitar acceso, rectificación, supresión, limitación, portabilidad u oposición, cuando proceda, o retirar tu consentimiento escribiendo al correo de contacto. También puedes darte de baja desde el enlace del boletín y presentar una reclamación ante la',
    contactPending: '[PENDIENTE: confirmar la identidad jurídica del responsable y los datos de contacto de su delegado de protección de datos, si procede.]',
    authority: 'Agencia Española de Protección de Datos (AEPD)',
  },
  en: {
    title: 'Privacy policy',
    controller: `${event.name} processes data for event accounts and the newsletter. You can contact us at`,
    purposes: 'Event account and newsletter',
    account: 'We use your email address and your name, if available, to manage your invited account and send your sign-in code. Sessions store your IP address and browser details (user agent). We also use your IP address temporarily to limit sign-in attempts.',
    accountBasis: '[PENDING: confirm the legal basis for invitation-based accounts and for limiting sign-in attempts.]',
    newsletter: 'With your consent, we use your email address to send a confirmation link. After you confirm, we send event updates. We record when you consented and which version of the wording you accepted.',
    providers: 'Service providers and transfers',
    processors: 'Vercel hosts the website, Neon provides the database and Resend sends emails.',
    arrangements: '[PENDING: verify data processing agreements, processing regions and any international transfers. If transfers take place, specify the destinations, safeguards and how to obtain a copy.]',
    retention: 'Retention',
    periods: 'We keep your confirmed subscription until you unsubscribe. The confirmation link expires after 48 hours.',
    retentionPending: '[PENDING: confirm retention periods for accounts, sessions, sign-in attempt data, unconfirmed subscriptions and backups.]',
    rights: 'Your rights',
    exercise: 'You can request access, rectification, erasure, restriction or portability, or object where applicable, or withdraw consent by emailing us. You can also unsubscribe using the newsletter link and lodge a complaint with the',
    contactPending: '[PENDING: confirm the controller’s legal identity and, if applicable, the data protection officer’s contact details.]',
    authority: 'Spanish Data Protection Agency (AEPD)',
  },
};

export function Privacy({ locale }: { locale: Locale }) {
  const p = t[locale];
  return <main id="main" className="cs ac ac-info">
    <SiteHeader locale={locale} page="privacidad" />
    <section className="cs-sub ac-policy" aria-labelledby="privacy-title">
      <h1 id="privacy-title">{p.title}</h1>
      <p>{p.controller} <a className="cs-policy-link" href={`mailto:${event.email}`}>{event.email}</a>.</p>
      <p>{p.contactPending}</p>
      <h2>{p.purposes}</h2>
      <p>{p.account}</p>
      <p>{p.accountBasis}</p>
      <p>{p.newsletter}</p>
      <h2>{p.providers}</h2>
      <p>{p.processors}</p>
      <p>{p.arrangements}</p>
      <h2>{p.retention}</h2>
      <p>{p.periods}</p>
      <p>{p.retentionPending}</p>
      <h2>{p.rights}</h2>
      <p>{p.exercise} <a className="cs-policy-link" href="https://www.aepd.es/" target="_blank" rel="noreferrer">{p.authority}</a>.</p>
    </section>
    <SiteFooter locale={locale} />
  </main>;
}
