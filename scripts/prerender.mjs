import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { event, render, speakers } from '../.prerender/entry-server.js';

const template = await readFile('dist/index.html', 'utf8');
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const origin = (process.env.SITE_ORIGIN || (vercelHost ? `https://${vercelHost}` : 'http://127.0.0.1:5173')).replace(/\/$/, '');
const pages = {
  '': { title: '26.02.2027', es: 'Un día de charlas TEDx en la Universidad Politécnica de Madrid: 26 de febrero de 2027, en la Escuela de Industriales (ETSII). Apúntate a las novedades.', en: 'A day of TEDx talks at Universidad Politécnica de Madrid: 26 February 2027, at the School of Industrial Engineering (ETSII). Sign up for updates.' },
  'partners/': { title: 'Partners', es: 'Cómo colaborar con TEDxUniversidad Politécnica Madrid: tres formas de participar en la jornada del 26 de febrero de 2027.', en: 'How to partner with TEDxUniversidad Politécnica Madrid: three ways to take part on 26 February 2027.' },
};
pages['login/'] = { title: { es: 'Acceso', en: 'Sign in' }, es: 'Acceso a tu cuenta de TEDxUniversidad Politécnica Madrid.', en: 'Sign in to your TEDxUniversidad Politécnica Madrid account.' };
pages['cuenta/'] = { title: { es: 'Cuenta', en: 'Account' }, es: 'Tu cuenta de TEDxUniversidad Politécnica Madrid.', en: 'Your TEDxUniversidad Politécnica Madrid account.' };
pages['boletin/'] = { title: { es: 'Boletín', en: 'Newsletter' }, es: 'Confirma tu suscripción al boletín o date de baja.', en: 'Confirm your newsletter subscription or unsubscribe.' };
pages['privacidad/'] = { title: { es: 'Privacidad', en: 'Privacy' }, es: 'Cómo tratamos los datos de la cuenta, del directorio y del boletín.', en: 'How we process account, directory and newsletter data.' };
pages['entradas/'] = { title: { es: 'Entradas', en: 'Tickets' }, es: 'Precios de las entradas de TEDxUniversidad Politécnica Madrid, 26 de febrero de 2027.', en: 'Ticket prices for TEDxUniversidad Politécnica Madrid, 26 February 2027.' };
pages['condiciones/'] = { title: { es: 'Condiciones de contratación', en: 'Terms of sale' }, es: 'Condiciones de contratación de las entradas.', en: 'Terms of sale for tickets.' };
pages['aviso-legal/'] = { title: { es: 'Aviso legal', en: 'Legal notice' }, es: 'Titular y datos legales de la web.', en: 'Website owner and legal details.' };
pages['directorio/'] = { title: { es: 'Directorio de participantes', en: 'Participant directory' }, es: 'Directorio de participantes por escuela e intereses.', en: 'Participant directory by school and interests.' };
pages['escaner/'] = { title: { es: 'Control de entrada', en: 'Check-in' }, es: 'Control de entrada, solo para la organización.', en: 'Check-in, for the organising team only.' };
pages['acreditaciones/'] = { title: { es: 'Acreditaciones', en: 'Badges' }, es: 'Acreditaciones para imprimir, solo para administración.', en: 'Badges to print, for admins only.' };
pages['pantalla/'] = { title: { es: 'Pantallas de la sala', en: 'Venue screens' }, es: 'Pantallas del evento, solo para la organización.', en: 'Event screens, for the organising team only.' };
pages['feed/'] = { title: { es: 'En directo', en: 'Live' }, es: 'Publicaciones de las personas que asisten al evento.', en: 'Posts from the people at the event.' };
pages['preview/'] = { title: '26.02.2027', es: 'Un día de charlas en la Escuela de Industriales de la UPM (ETSII, Madrid). 26 de febrero de 2027.', en: 'A day of talks at the UPM School of Industrial Engineering (ETSII, Madrid). 26 February 2027.' };
for (const s of speakers) if (s.slug) pages[`preview/ponentes/${s.slug}/`] = { title: s.name, es: `${s.name}, ponente de TEDxUniversidad Politécnica Madrid. 26 de febrero de 2027, ETSII, Madrid.`, en: `${s.name}, speaker at TEDxUniversidad Politécnica Madrid. 26 February 2027, ETSII, Madrid.` };
// Lo único que sale en buscadores, y solo en producción. El resto lleva noindex: no se bloquea en robots.txt, porque Google tiene que poder leerlo.
const PUBLIC = [''];
const listed = page => process.env.VERCEL_ENV === 'production' && PUBLIC.includes(page);
// Ficha del evento y nombre del sitio para Google (schema.org), solo en la portada. ALIAS: cómo lo busca la gente; no es texto visible.
const ALIAS = ['TEDxUPM', 'TEDx UPM'];
const schema = locale => JSON.stringify({ '@context': 'https://schema.org', '@graph': [
  { '@type': 'WebSite', name: event.name, alternateName: ALIAS, url: `${origin}/` },
  { '@type': 'Event', name: event.name, description: pages[''][locale], startDate: `${event.date}T09:00:00+01:00`, url: `${origin}/${locale}/`,
    eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: event.venue, address: { '@type': 'PostalAddress', streetAddress: event.address.split(' · ')[0], postalCode: '28006', addressLocality: 'Madrid', addressCountry: 'ES' } },
    organizer: { '@type': 'Organization', name: event.name, alternateName: ALIAS, url: `${origin}/`, sameAs: [event.instagram, event.linkedin, event.officialUrl] } },
] });
// Imagen al compartir un enlace (WhatsApp, LinkedIn…): la misma en todas las páginas e idiomas. Si cambia, usa otro nombre de archivo: las redes guardan la anterior.
const card = alt => `<meta property="og:image" content="${origin}/img/enlace.jpg" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta property="og:image:alt" content="${alt}" /><meta name="twitter:card" content="summary_large_image" />`;
const image = {
  es: card('TEDxUniversidad Politécnica Madrid, 26.02.2027, ETSII, Madrid. Dibujo de la máquina de vapor de la escuela delante de una X roja.'),
  en: card('TEDxUniversidad Politécnica Madrid, 26.02.2027, ETSII, Madrid. Drawing of the school’s steam engine in front of a red X.'),
};
const html = (locale, page) => {
  const title = typeof pages[page].title === 'string' ? pages[page].title : pages[page].title[locale];
  return template
    .replace('lang="es"', `lang="${locale}"`)
    .replace(/<title>.*?<\/title>/, `<title>TEDxUniversidad Politécnica Madrid · ${title}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${pages[page][locale]}" />`)
    .replace('<!--app-html-->', render(`/${locale}/${page}`))
    .replace('</head>', `<link rel="canonical" href="${origin}/${locale}/${page}" /><link rel="alternate" hreflang="es" href="${origin}/es/${page}" /><link rel="alternate" hreflang="en" href="${origin}/en/${page}" /><link rel="alternate" hreflang="x-default" href="${origin}/es/${page}" />${listed(page) ? '' : '<meta name="robots" content="noindex,nofollow" />'}${page ? '' : `<script type="application/ld+json">${schema(locale)}</script>`}<meta property="og:title" content="TEDxUniversidad Politécnica Madrid · ${title}" /><meta property="og:description" content="${pages[page][locale]}" /><meta property="og:type" content="website" /><meta property="og:url" content="${origin}/${locale}/${page}" />${image[locale]}</head>`);
};

for (const locale of ['es', 'en']) {
  for (const page of Object.keys(pages)) {
    await mkdir(resolve('dist', locale, page), { recursive: true });
    await writeFile(resolve('dist', locale, page, 'index.html'), html(locale, page));
  }
}
await writeFile('dist/index.html', html('es', ''));
const urls = PUBLIC.flatMap(page => ['es', 'en'].map(locale => `<url><loc>${origin}/${locale}/${page}</loc></url>`)).join('');
await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`);
console.log(`Prerendered ${Object.keys(pages).length} pages in ES/EN.`);
