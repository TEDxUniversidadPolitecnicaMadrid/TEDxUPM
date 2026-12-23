import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { href, type Locale } from '../data/event';
import { SiteHeader } from './Site';

// Control de entrada para el staff (/:lang/escaner/): cámara, búsqueda manual y deshacer. Pensado para el móvil y para la cola:
// tras cada lectura se para y espera a «Siguiente», para que el mismo QR delante de la cámara no salga después como «ya usado».
const t = {
  es: {
    title: 'Control de entrada', loading: 'Cargando…', noAccess: 'Esta página es solo para la organización.', login: 'Entrar', account: 'Mi cuenta',
    start: 'Abrir la cámara', aim: 'Apunta al QR del pase', next: 'Siguiente', undo: 'Deshacer entrada', undone: 'Entrada deshecha: el pase vuelve a estar sin usar.',
    camera: 'No se puede usar la cámara. Da permiso en el navegador o busca a la persona por su nombre.',
    search: 'Buscar por nombre o correo', find: 'Buscar', none: 'Nadie coincide. Prueba con otro nombre o con el correo.', enter: 'Marcar entrada',
    offline: 'Sin conexión: no se ha podido comprobar. Vuelve a escanear o usa la lista de respaldo.', stale: 'Esa entrada ha cambiado desde otro móvil. Busca a la persona para ver cómo está ahora.', expired: 'Tu sesión ha caducado. Vuelve a entrar.', error: 'No se ha podido completar. Inténtalo de nuevo.',
    result: { checked_in: 'Adelante', already_checked_in: 'Pase ya usado', revoked: 'Pase anulado', not_found: 'Pase no válido' },
    hint: { checked_in: '', already_checked_in: 'Entró a las', revoked: 'No puede entrar con este pase. Avisa a la organización.', not_found: 'Este QR no es de ningún pase. Busca a la persona por su nombre.' },
    byMe: '(lo marcaste tú)', status: { valid: 'Sin usar', used: 'Ya ha entrado', revoked: 'Anulado' }, noName: 'Sin nombre',
    roles: { attendee: 'Asistente', speaker: 'Ponente', staff: 'Organización', admin: 'Administración' },
  },
  en: {
    title: 'Check-in', loading: 'Loading…', noAccess: 'This page is for the organising team only.', login: 'Sign in', account: 'My account',
    start: 'Open the camera', aim: 'Point at the pass QR code', next: 'Next', undo: 'Undo check-in', undone: 'Check-in undone: the pass is unused again.',
    camera: 'The camera is not available. Allow it in the browser or search for the person by name.',
    search: 'Search by name or email', find: 'Search', none: 'No matches. Try another name or the email.', enter: 'Check in',
    offline: 'No connection: the pass could not be checked. Scan again or use the backup list.', stale: 'That check-in was changed on another phone. Search for the person to see their current status.', expired: 'Your session has expired. Sign in again.', error: 'Something went wrong. Please try again.',
    result: { checked_in: 'Go ahead', already_checked_in: 'Pass already used', revoked: 'Pass cancelled', not_found: 'Pass not valid' },
    hint: { checked_in: '', already_checked_in: 'Entered at', revoked: 'They cannot enter with this pass. Tell the organisers.', not_found: 'This QR code does not belong to any pass. Search for the person by name.' },
    byMe: '(marked by you)', status: { valid: 'Not used', used: 'Already in', revoked: 'Cancelled' }, noName: 'No name',
    roles: { attendee: 'Attendee', speaker: 'Speaker', staff: 'Staff', admin: 'Admin' },
  },
};

type Person = { id: string; name: string | null; email: string; role: keyof (typeof t)['es']['roles']; status: 'valid' | 'used' | 'revoked'; checkedInAt: string | null; byMe: boolean };
type Result = { result: keyof (typeof t)['es']['result']; person?: Person };
const ICON = { checked_in: 'M4 13l5 5L20 6', already_checked_in: 'M12 4v10M12 18v2', revoked: 'M5 5l14 14M19 5L5 19', not_found: 'M5 5l14 14M19 5L5 19' };

// Con la wifi de un evento, mejor avisar pronto que dejar la cola esperando.
const post = (path: string, body: object) =>
  fetch(`/api/passes/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });

export function Scanner({ locale }: { locale: Locale }) {
  const p = t[locale];
  const [access, setAccess] = useState<'loading' | 'login' | 'denied' | 'ok' | 'error'>('loading');
  const [camera, setCamera] = useState(false);
  const [shown, setShown] = useState<Result | null>(null);
  const [notice, setNotice] = useState('');
  const [people, setPeople] = useState<Person[] | null>(null);
  const [busy, setBusy] = useState(false);
  const video = useRef<HTMLVideoElement>(null), next = useRef<HTMLButtonElement>(null), query = useRef('');

  useEffect(() => {
    fetch('/api/auth/me').then(async r => setAccess(r.status === 401 ? 'login' : !r.ok ? 'error' : ['staff', 'admin'].includes((await r.json()).role) ? 'ok' : 'denied')).catch(() => setAccess('error'));
  }, []);

  const failed = (status?: number) => setNotice(status === 401 ? p.expired : status === 409 ? p.stale : status ? p.error : p.offline);
  const mark = useCallback(async (path: 'scan' | 'checkin', body: object) => {
    setBusy(true); setNotice('');
    const r = await post(path, body).catch(() => null);
    setBusy(false);
    if (!r?.ok) { failed(r?.status); return; }
    const data: Result = await r.json();
    setShown(data);
    navigator.vibrate?.(data.result === 'checked_in' ? 80 : [120, 80, 120]);
  }, [p]);

  // La cámara sigue abierta entre lecturas (abrirla tarda); solo se deja de leer mientras hay un resultado o una petición en curso.
  useEffect(() => {
    if (!camera) return;
    let stream: MediaStream | undefined, gone = false;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } }).then(s => {
      stream = s;
      if (gone || !video.current) { s.getTracks().forEach(track => track.stop()); return; }
      video.current.srcObject = s;
      return video.current.play();
    }).catch(() => { if (!gone) { setCamera(false); setNotice(p.camera); } });
    if (!navigator.mediaDevices) { setCamera(false); setNotice(p.camera); }
    return () => { gone = true; stream?.getTracks().forEach(track => track.stop()); };
  }, [camera]);

  const reading = camera && !shown && !busy;
  useEffect(() => {
    if (!reading) return;
    let stop = false, timer = 0;
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
    import('jsqr').then(({ default: jsQR }) => {
      const tick = () => {
        if (stop) return;
        const v = video.current;
        if (v && ctx && v.videoWidth) {
          const scale = Math.min(1, 640 / Math.min(v.videoWidth, v.videoHeight));
          canvas.width = v.videoWidth * scale; canvas.height = v.videoHeight * scale;
          ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
          const code = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' });
          if (code?.data) { mark('scan', { code: code.data }); return; }
        }
        timer = window.setTimeout(tick, 120);
      };
      tick();
    }).catch(() => setNotice(p.offline));
    return () => { stop = true; clearTimeout(timer); };
  }, [reading, mark]);

  useEffect(() => { if (shown) next.current?.focus(); }, [shown]);

  const search = async (q: string) => {
    query.current = q;
    const r = await post('search', { q }).catch(() => null);
    if (r?.ok) { setPeople((await r.json()).people); setNotice(''); } else failed(r?.status);
  };
  const proceed = async () => { setShown(null); if (people) await search(query.current); };
  const undo = async ({ id, checkedInAt }: Person) => {
    const r = await post('undo', { id, checkedInAt }).catch(() => null);
    if (!r?.ok) { if (r?.status === 409) await proceed(); failed(r?.status); return; }
    await proceed(); setNotice(p.undone); // después de buscar, que borra el aviso
  };
  const time = (iso: string) => new Date(iso).toLocaleTimeString(locale === 'es' ? 'es-ES' : 'en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });

  return <main id="main" className="cs ac wf dir sc">
    <SiteHeader locale={locale} page="escaner" />
    <div className="dir-content sc-body">
      <h1>{p.title}</h1>
      {access !== 'ok' ? <>
        <p role="status">{access === 'loading' ? p.loading : access === 'error' ? p.error : p.noAccess}</p>
        {access === 'login' && <a className="ac-link" href={href(locale, 'login')}>{p.login}</a>}
        {access === 'denied' && <a className="ac-link" href={href(locale, 'cuenta')}>{p.account}</a>}
      </> : <>
        <div className="sc-camera">
        <div className="sc-stage" data-on={camera || undefined}>
          {camera ? <video ref={video} muted playsInline aria-label={p.aim} /> : <button type="button" className="sc-main" onClick={() => { setNotice(''); setCamera(true); }}>{p.start}</button>}
          {camera && !shown && <p className="sc-aim">{p.aim}</p>}
        </div>
        <p className="sc-notice" role="status">{notice}</p>
        </div>
        {shown && <div className="sc-result" data-result={shown.result} role="alertdialog" aria-labelledby="sc-res" aria-describedby="sc-who">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[shown.result]} /></svg>
          <h2 id="sc-res">{p.result[shown.result]}</h2>
          <div id="sc-who">
            {shown.person && <p className="sc-name">{shown.person.name || shown.person.email}</p>}
            {shown.person && <p>{p.roles[shown.person.role]}</p>}
            {p.hint[shown.result] && <p>{p.hint[shown.result]}{shown.result === 'already_checked_in' && shown.person?.checkedInAt && ` ${time(shown.person.checkedInAt)} ${shown.person.byMe ? p.byMe : ''}`}</p>}
          </div>
          <div className="sc-actions">
            <button ref={next} type="button" className="sc-main" onClick={proceed}>{p.next}</button>
            {shown.person?.status === 'used' && <button type="button" className="sc-undo" onClick={() => undo(shown.person!)}>{p.undo}</button>}
          </div>
        </div>}
        <div className="sc-find">
        <form className="sc-search" role="search" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); search(String(new FormData(e.currentTarget).get('q'))); }}>
          <label htmlFor="sc-q">{p.search}</label>
          <div><input id="sc-q" name="q" type="search" required minLength={2} maxLength={100} autoComplete="off" autoCapitalize="none" /><button type="submit">{p.find}</button></div>
        </form>
        {people && (people.length ? <ul className="sc-people" role="list">{people.map(x => <li key={x.id}>
          <div><strong>{x.name || p.noName}</strong><span>{x.email}</span><span data-status={x.status}>{p.roles[x.role]}, {p.status[x.status].toLowerCase()}{x.checkedInAt && x.status === 'used' && `, ${time(x.checkedInAt)}`}</span></div>
          {x.status === 'valid' && <button type="button" disabled={busy} onClick={() => mark('checkin', { id: x.id })}>{p.enter}</button>}
          {x.status === 'used' && <button type="button" className="ac-link" onClick={() => undo(x)}>{p.undo}</button>}
        </li>)}</ul> : <p>{p.none}</p>)}
        </div>
      </>}
    </div>
  </main>;
}
