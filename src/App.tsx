import { localeOf, pageOf, slugOf } from './data/event';
import { Account, Login } from './components/Auth';
import { ComingSoon } from './components/ComingSoon';
import { Directory } from './components/Directory';
import { FinalHome } from './components/FinalHome';
import { Legal } from './components/Legal';
import { Newsletter } from './components/Newsletter';
import { Privacy } from './components/Privacy';
import { Partners } from './components/Partners';
import { SpeakerPage } from './components/SpeakerPage';
import { Tickets } from './components/Tickets';

// Home pública: la coming soon. La web nueva, en /:lang/preview/ (y sus ponentes en /:lang/preview/ponentes/:slug/)
// hasta el lanzamiento. La web anterior está en src/legacy/.
export function App({ initialPath }: { initialPath: string }) {
  const locale = localeOf(initialPath), page = pageOf(initialPath), slug = slugOf(initialPath);
  if (page === 'login') return <Login locale={locale} />;
  if (page === 'boletin') return <Newsletter locale={locale} />;
  if (page === 'privacidad') return <Privacy locale={locale} />;
  if (page === 'entradas') return <Tickets locale={locale} />;
  if (page === 'condiciones' || page === 'aviso-legal') return <Legal locale={locale} page={page} />;
  if (page === 'cuenta') return <Account locale={locale} />;
  if (page === 'directorio') return <Directory locale={locale} />;
  if (page === 'partners') return <Partners locale={locale} />;
  if (page === 'preview') return slug ? <SpeakerPage locale={locale} slug={slug} /> : <FinalHome locale={locale} />;
  return <ComingSoon locale={locale} />;
}
