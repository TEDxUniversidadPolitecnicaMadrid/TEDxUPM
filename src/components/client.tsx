// Lo común de las páginas con sesión: peticiones a la API y mensaje de estado.
// Mismo origen: la cookie de sesión (httpOnly) viaja sola. Rutas relativas a /api/auth/, o absolutas (/api/directory/me).
export const api = (path: string, method = 'GET', body?: object) =>
  fetch(path.startsWith('/') ? path : `/api/auth/${path}`, { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body && JSON.stringify(body) });

export type Msg = { text: string; error?: boolean } | null;

// Región de estado siempre presente para que los lectores de pantalla anuncien cada cambio.
export const Status = ({ msg, id }: { msg: Msg; id?: string }) =>
  <p id={id} className="ac-msg" role="status" data-error={msg?.error || undefined}>{msg?.text}</p>;
