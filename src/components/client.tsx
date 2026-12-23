import type { Locale } from '../data/event';

// Lo común de las páginas con sesión: peticiones a la API y mensaje de estado.
// Mismo origen: la cookie de sesión (httpOnly) viaja sola. Rutas relativas a /api/auth/, o absolutas (/api/directory/me).
export const api = (path: string, method = 'GET', body?: object) =>
  fetch(path.startsWith('/') ? path : `/api/auth/${path}`, { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body && JSON.stringify(body) });

// «¿Seguro?» antes de borrar o anular algo. <dialog> nativo: Escape y «Cancelar» no hacen nada, y el foco empieza en «Cancelar».
export const ask = (question: string, locale: Locale) => new Promise<boolean>(resolve => {
  const [no, yes] = locale === 'es' ? ['Cancelar', 'Confirmar'] : ['Cancel', 'Confirm'];
  const dialog = document.createElement('dialog'), back = document.activeElement as HTMLElement | null;
  dialog.className = 'ask';
  dialog.innerHTML = '<form method="dialog"><p id="ask-text"></p><div><button value="no" autofocus></button><button value="yes"></button></div></form>';
  dialog.setAttribute('aria-labelledby', 'ask-text');
  dialog.querySelector('p')!.textContent = question; // como texto: puede llevar un correo o un nombre
  dialog.querySelectorAll('button').forEach((b, i) => { b.textContent = [no, yes][i]; });
  dialog.addEventListener('close', () => { dialog.remove(); back?.focus(); resolve(dialog.returnValue === 'yes'); });
  document.body.append(dialog);
  dialog.showModal();
});

export type Msg = { text: string; error?: boolean } | null;

// Región de estado siempre presente para que los lectores de pantalla anuncien cada cambio.
export const Status = ({ msg, id }: { msg: Msg; id?: string }) =>
  <p id={id} className="ac-msg" role="status" data-error={msg?.error || undefined}>{msg?.text}</p>;
