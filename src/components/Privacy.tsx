import { event, type Locale } from '../data/event';
import { Arrow, SiteFooter, SiteHeader } from './Site';

const t = {
  es: {
    title: 'Política de privacidad',
    controller: `${event.name} trata los datos de la cuenta del evento, del directorio de participantes y del boletín. Puedes escribirnos a`,
    purposes: 'Cuenta, pase, directorio, feed y boletín',
    account: 'Usamos tu correo y tu nombre, si consta, para gestionar tu cuenta invitada y enviarte el código de acceso. La sesión registra tu dirección IP y los datos de tu navegador (user-agent). También usamos la IP para limitar intentos. Los datos de la cuenta (correo y, si constan, nombre y rol) los introduce la organización al invitarte; no los recogemos de ti directamente.',
    accountBasis: 'Tratamos estos datos por nuestro interés legítimo en organizar el evento, dar acceso a las personas invitadas y proteger las cuentas frente a accesos no autorizados (art. 6.1.f del RGPD). Puedes oponerte escribiéndonos.',
    directory: 'La ficha del directorio de participantes es opcional. Con tu consentimiento, que das al activarla y puedes retirar cuando quieras, mostramos tu nombre y lo que rellenes en ella, nunca tu correo. Solo la ven quienes también aparecen en el directorio. Se borra al borrar tu ficha o tu cuenta y, como mucho, un mes después del evento.',
    pass: 'Para darte acceso al evento generamos un pase con un código QR único, te lo enviamos por correo y anotamos la hora a la que entras y quién de la organización lo registra. El personal de la entrada puede buscarte por nombre o correo y la organización guarda una lista de respaldo para ese día. El QR no contiene tus datos. También imprimimos tu acreditación, con tu nombre, tu rol y, si has activado tu ficha del directorio, tu escuela.',
    feed: 'Si publicas, comentas o reaccionas en el feed, lo ven con tu nombre todas las personas con acceso al evento. Publicar es voluntario. Puedes borrar lo tuyo cuando quieras y se borra también con tu cuenta. Junto a tu nombre sale tu función si eres ponente o de la organización, y las personas que administran el evento ven también tu correo. Las imágenes se guardan sin datos de ubicación. Si aparecen otras personas, pídeles permiso antes. La organización puede retirar publicaciones.',
    newsletter: 'Con tu consentimiento, usamos tu correo para enviarte un enlace de confirmación y, una vez que confirmes, novedades sobre el evento. Registramos cuándo consentiste y qué versión del texto aceptaste.',
    providers: 'Proveedores y transferencias',
    processors: 'Vercel aloja la web, Neon presta el servicio de base de datos y Resend envía los correos.',
    arrangements: 'Son empresas de Estados Unidos. La base de datos y las funciones del servidor están en ese país, por lo que tus datos se transfieren fuera del Espacio Económico Europeo. Puedes escribirnos para pedir información sobre las garantías aplicables.',
    retention: 'Conservación',
    periods: 'Conservamos la suscripción confirmada hasta que solicites la baja. El enlace de confirmación caduca a las 48 horas.',
    accountRetention: 'Conservamos los datos de tu cuenta y tu invitación hasta que borres la cuenta o nos pidas que los eliminemos. La sesión caduca a los 7 días y el código de acceso, a los 10 minutos. Si no confirmas el alta en el boletín, borramos tu correo a partir de los 30 días de caducar el enlace. Los registros para limitar intentos se conservan mientras hagan falta para proteger el acceso.',
    eventRetention: 'Si borras tu cuenta y habías comprado la entrada, conservamos tu correo, tu nombre y tu pase para que puedas entrar. Borramos las cuentas, los pases, los registros de entrada y el contenido del feed, como mucho, un mes después del evento. De las compras conservamos lo que exija la ley.',
    rights: 'Tus derechos',
    exercise: 'Puedes solicitar acceso, rectificación, supresión, limitación, portabilidad u oposición, cuando proceda, o retirar tu consentimiento escribiendo al correo de contacto. También puedes darte de baja desde el enlace del boletín y presentar una reclamación ante la',
    organiser: 'El responsable del tratamiento es el equipo organizador del evento, un evento TEDx independiente con licencia de TED. Atendemos cualquier consulta sobre tus datos en ese mismo correo.',
    authority: 'Agencia Española de Protección de Datos (AEPD)',
  },
  en: {
    title: 'Privacy policy',
    controller: `${event.name} processes data for event accounts, the participant directory and the newsletter. You can contact us at`,
    purposes: 'Account, pass, directory, feed and newsletter',
    account: 'We use your email address and your name, if available, to manage your invited account and send your sign-in code. Sessions store your IP address and browser details (user agent). We also use your IP address to limit sign-in attempts. Your account data (email address and, if available, name and role) is entered by the organisers when they invite you; we do not collect it from you directly.',
    accountBasis: 'We process this data based on our legitimate interest in organising the event, giving access to invited people and protecting accounts against unauthorised access (Art. 6(1)(f) GDPR). You can object by emailing us.',
    directory: 'Your participant directory profile is optional. With your consent, which you give by turning it on and can withdraw at any time, we show your name and what you fill in, never your email address. Only people who also appear in the directory can see it. It is deleted when you delete your profile or your account and, at the latest, one month after the event.',
    pass: 'To let you into the event we create a pass with a unique QR code, email it to you and record when you enter and which organiser checks you in. Door staff can look you up by name or email, and the organisers keep a backup list for that day. The QR code does not contain your data. We also print your badge, with your name, your role and, if you turned on your directory profile, your school.',
    feed: 'If you post, comment or react in the feed, everyone with access to the event sees it with your name. Posting is optional. You can delete what is yours at any time, and it is also deleted with your account. Your role is shown next to your name if you are a speaker or an organiser, and event admins also see your email address. Images are stored without location data. If other people appear in them, ask for their permission first. The organisers can remove posts.',
    newsletter: 'With your consent, we use your email address to send a confirmation link. After you confirm, we send event updates. We record when you consented and which version of the wording you accepted.',
    providers: 'Service providers and transfers',
    processors: 'Vercel hosts the website, Neon provides the database and Resend sends emails.',
    arrangements: 'They are US companies. The database and server functions are located in that country, so your data is transferred outside the European Economic Area. You can email us to ask about the safeguards that apply.',
    retention: 'Retention',
    periods: 'We keep your confirmed subscription until you unsubscribe. The confirmation link expires after 48 hours.',
    accountRetention: 'We keep your account and invitation data until you delete your account or ask us to remove it. Sessions expire after 7 days and sign-in codes after 10 minutes. If you do not confirm your newsletter subscription, we delete your email address once 30 days have passed since the link expired. Records used to limit sign-in attempts are kept for as long as they are needed to protect access.',
    eventRetention: 'If you delete your account and had bought a ticket, we keep your email address, name and pass so that you can still get in. We delete accounts, passes, check-in records and feed content one month after the event at the latest. We keep purchase records for as long as the law requires.',
    rights: 'Your rights',
    exercise: 'You can request access, rectification, erasure, restriction or portability, or object where applicable, or withdraw consent by emailing us. You can also unsubscribe using the newsletter link and lodge a complaint with the',
    organiser: 'The data controller is the team organising the event, an independent TEDx event licensed by TED. We answer any questions about your data at that same address.',
    authority: 'Spanish Data Protection Agency (AEPD)',
  },
};

export function Privacy({ locale }: { locale: Locale }) {
  const p = t[locale];
  return <main id="main" className="cs ac">
    <SiteHeader locale={locale} page="privacidad" />
    <section className="cs-sub ac-policy" aria-labelledby="privacy-title">
      <h1 id="privacy-title">{p.title}</h1>
      <p>{p.controller} <a className="cs-policy-link" href={`mailto:${event.email}`}>{event.email}</a>.</p>
      <p>{p.organiser}</p>
      <h2>{p.purposes}</h2>
      <p>{p.account}</p>
      <p>{p.accountBasis}</p>
      <p>{p.pass}</p>
      <p>{p.directory}</p>
      <p>{p.feed}</p>
      <p>{p.newsletter}</p>
      <h2>{p.providers}</h2>
      <p>{p.processors}</p>
      <p>{p.arrangements}</p>
      <h2>{p.retention}</h2>
      <p>{p.periods}</p>
      <p>{p.accountRetention}</p>
      <p>{p.eventRetention}</p>
      <h2>{p.rights}</h2>
      <p>{p.exercise} <a className="cs-policy-link" href="https://www.aepd.es/" target="_blank" rel="noreferrer">{p.authority} <Arrow /></a>.</p>
    </section>
    <SiteFooter locale={locale} />
  </main>;
}
