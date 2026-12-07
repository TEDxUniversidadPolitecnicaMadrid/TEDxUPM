import { useEffect, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { event, type Locale } from '../data/event';
import { SiteFooter, SiteHeader } from './Site';

const t = {
  es: {
    title: 'Boletín', loading: 'Leyendo el enlace…',
    confirm: 'Confirmar mi suscripción', unsubscribe: 'Darme de baja',
    confirmed: 'Has confirmado tu suscripción.', unsubscribed: 'Te has dado de baja.',
    invalid: `El enlace no es válido, ha caducado o ya se ha usado. Si necesitas ayuda, escribe a ${event.email}.`,
    error: 'No se ha podido completar la solicitud. Inténtalo de nuevo.',
  },
  en: {
    title: 'Newsletter', loading: 'Reading the link…',
    confirm: 'Confirm my subscription', unsubscribe: 'Unsubscribe',
    confirmed: 'Your subscription is confirmed.', unsubscribed: 'You have unsubscribed.',
    invalid: `This link is invalid, has expired or has already been used. For help, email ${event.email}.`,
    error: 'We could not complete your request. Please try again.',
  },
};

type Action = 'confirm' | 'unsubscribe';

export function Newsletter({ locale }: { locale: Locale }) {
  const p = t[locale];
  const [link, setLink] = useState<{ token: string; action: Action } | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'sending' | 'done' | 'invalid' | 'error'>('loading');
  const messageRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    // El token va en el fragmento (#t= o #baja=): el navegador no lo envía al servidor.
    const params = new URLSearchParams(location.hash.slice(1));
    const confirmation = params.get('t'), unsubscribe = params.get('baja');
    const token = confirmation || unsubscribe;
    if (!token || (confirmation && unsubscribe)) {
      setStatus('invalid');
      return;
    }
    setLink({ token, action: confirmation ? 'confirm' : 'unsubscribe' });
    setStatus('ready');
  }, []);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!link || (status !== 'ready' && status !== 'error')) return;
    setStatus('sending');
    try {
      const result = await fetch(`/api/subscribe/${link.action}/`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: link.token }),
      });
      if (result.ok) history.replaceState(null, '', location.pathname);
      flushSync(() => setStatus(result.ok ? 'done' : result.status === 400 ? 'invalid' : 'error'));
    } catch { flushSync(() => setStatus('error')); }
    // Al terminar, el foco pasa al mensaje: el botón puede desaparecer y el foco se perdería.
    messageRef.current?.focus();
  };

  const action = link?.action === 'unsubscribe' ? 'unsubscribe' : 'confirm';
  const langPath = link && status !== 'done' && status !== 'invalid'
    ? `boletin/#${new URLSearchParams({ [action === 'confirm' ? 't' : 'baja']: link.token })}`
    : undefined;
  const message = status === 'loading' ? p.loading : status === 'invalid' ? p.invalid : status === 'error' ? p.error
    : status === 'done' ? (action === 'confirm' ? p.confirmed : p.unsubscribed) : '';

  return <main id="main" className="cs ac">
    <SiteHeader locale={locale} page="boletin" langPath={langPath} />
    <section className="cs-sub" aria-labelledby="newsletter-title">
      <h1 id="newsletter-title">{p.title}</h1>
      {link && status !== 'done' && status !== 'invalid' && <form onSubmit={submit}>
        <div className="cs-sub-row"><button type="submit" disabled={status === 'sending'}>{p[action]}</button></div>
      </form>}
      <p className="ac-msg" role="status" tabIndex={-1} ref={messageRef}>{message}</p>
    </section>
    <SiteFooter locale={locale} />
  </main>;
}
