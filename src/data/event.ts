export type Locale = 'es' | 'en';
export type Page = 'home' | 'partners' | 'preview' | 'login' | 'cuenta' | 'privacidad' | 'boletin' | 'directorio' | 'entradas' | 'condiciones' | 'aviso-legal';

export const event = {
  name: 'TEDxUniversidad Politécnica Madrid',
  date: '2027-02-26',
  venue: 'ETSII · Universidad Politécnica de Madrid',
  address: 'Calle de José Gutiérrez Abascal, 2 · Madrid',
  officialUrl: 'https://www.ted.com/tedx/events/68819',
  // Euros, IVA incluido.
  tickets: { general: 25, upm: 15 },
  directions: 'https://www.google.com/maps/search/?api=1&query=Calle+de+Jose+Gutierrez+Abascal+2+Madrid',
  domain: 'tedxuniversidadpolitecnicamadrid.es',
  email: 'tedxupm@upm.es',
  instagram: 'https://www.instagram.com/tedx.upm/',
  linkedin: 'https://www.linkedin.com/company/tedxuniversidad-polit%C3%A9cnica-de-madrid/',
};

export const localeOf = (path: string): Locale => (path.split('/')[1] === 'en' ? 'en' : 'es');
// La web nueva vive en /:lang/preview/ (con noindex) mientras la home pública sigue siendo la coming soon.
export const pageOf = (path: string): Page => { const s = path.split('/')[2]; return s === 'partners' || s === 'preview' || s === 'login' || s === 'cuenta' || s === 'privacidad' || s === 'boletin' || s === 'directorio' || s === 'entradas' || s === 'condiciones' || s === 'aviso-legal' ? s : 'home'; };
// /:lang/preview/ponentes/:slug/
export const slugOf = (path: string) => (path.split('/')[3] === 'ponentes' ? path.split('/')[4] ?? '' : '');
export const href = (locale: Locale, page: Page = 'home') => `/${locale}/${page === 'home' ? '' : `${page}/`}`;
