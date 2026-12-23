import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { href, type Locale } from '../data/event';
import { MAX_IMAGE_BYTES, MAX_TEXT, REACTIONS, isMentioned, mentionQueryAt, mentionSegments, type Comment, type Feed as FeedData, type Mention, type Post } from '../data/feed';
import { api, ask, Status, type Msg } from './client';
import { initialsOf } from './DirectoryCard';
import { SiteFooter, SiteHeader } from './Site';

// Feed en directo (WP-11), con el funcionamiento del de HackSpain. Se refresca solo mientras la pestaña está a la vista.
const EVERY_MS = 10_000;
const t = {
  es: {
    title: 'En directo', loading: 'Cargando…', login: 'Entra en tu cuenta para ver el feed.', loginLink: 'Entrar', error: 'No se ha podido completar. Inténtalo de nuevo.',
    write: 'Nueva publicación', placeholder: '¿Qué te está pareciendo? Menciona a alguien con @', image: 'Añadir imagen', removeImage: 'Quitar', publish: 'Publicar', sending: 'Publicando…',
    notice: 'Lo verán, con tu nombre, todas las personas con acceso al evento.', left: (n: number) => `Quedan ${n} caracteres`,
    opens: (d: string) => `Se podrá publicar a partir del ${d}.`, closed: 'El feed está cerrado: ya no se puede publicar.', empty: 'Todavía no hay nada. Publica lo primero.', emptyClosed: 'Todavía no hay nada.',
    now: 'ahora mismo', react: 'Reaccionar', comments: (n: number) => n === 1 ? '1 comentario' : `${n} comentarios`, comment: 'Comentar', addComment: 'Escribe un comentario', send: 'Enviar',
    remove: 'Borrar', confirm: '¿Borrar esta publicación? No se puede deshacer.', confirmComment: '¿Borrar este comentario?', more: 'Ver anteriores', photo: (n: string) => `Imagen publicada por ${n}`, people: 'Personas que puedes mencionar',
    errors: { closed: 'El feed está cerrado.', name: 'Antes de publicar, escribe tu nombre en Mi cuenta.', text: `Escribe algo, con ${MAX_TEXT} caracteres como mucho.`, image: 'La imagen no vale: usa JPG, PNG o WebP.', wait: 'Vas muy rápido. Espera unos segundos.', images: 'No caben más imágenes por hoy. Puedes publicar sin imagen.' } as Record<string, string>,
    roles: { speaker: 'Ponente', staff: 'Organización', admin: 'Organización' } as Record<string, string>,
    window: 'Horario del feed', from: 'Abre', to: 'Cierra', save: 'Guardar', saved: 'Horario guardado.', badWindow: 'El cierre tiene que ser posterior a la apertura.',
  },
  en: {
    title: 'Live', loading: 'Loading…', login: 'Sign in to see the feed.', loginLink: 'Sign in', error: 'Something went wrong. Please try again.',
    write: 'New post', placeholder: 'How is it going? Mention someone with @', image: 'Add image', removeImage: 'Remove', publish: 'Post', sending: 'Posting…',
    notice: 'Everyone with access to the event will see it, with your name.', left: (n: number) => `${n} characters left`,
    opens: (d: string) => `Posting opens on ${d}.`, closed: 'The feed is closed: posting is no longer possible.', empty: 'Nothing here yet. Write the first post.', emptyClosed: 'Nothing here yet.',
    now: 'just now', react: 'React', comments: (n: number) => n === 1 ? '1 comment' : `${n} comments`, comment: 'Comment', addComment: 'Write a comment', send: 'Send',
    remove: 'Delete', confirm: 'Delete this post? This cannot be undone.', confirmComment: 'Delete this comment?', more: 'See older posts', photo: (n: string) => `Image posted by ${n}`, people: 'People you can mention',
    errors: { closed: 'The feed is closed.', name: 'Before posting, add your name in My account.', text: `Write something, ${MAX_TEXT} characters at most.`, image: 'That image does not work: use JPG, PNG or WebP.', wait: 'Too fast. Wait a few seconds.', images: 'No more images fit today. You can post without one.' } as Record<string, string>,
    roles: { speaker: 'Speaker', staff: 'Organising team', admin: 'Organising team' } as Record<string, string>,
    window: 'Feed schedule', from: 'Opens', to: 'Closes', save: 'Save', saved: 'Schedule saved.', badWindow: 'The closing time must be after the opening time.',
  },
};
type Copy = (typeof t)['es'];
const lang = (l: Locale) => (l === 'es' ? 'es-ES' : 'en-GB');

function timeAgo(iso: string, locale: Locale, now: string) {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000), rtf = new Intl.RelativeTimeFormat(lang(locale), { numeric: 'auto' });
  if (min < 1) return now;
  if (min < 60) return rtf.format(-min, 'minute');
  if (min < 1440) return rtf.format(-Math.round(min / 60), 'hour');
  return new Date(iso).toLocaleString(lang(locale), { dateStyle: 'medium', timeStyle: 'short' });
}

// Se reduce en el móvil antes de subirla: ahorra datos y, al volver a codificarla, se pierden los metadatos (ubicación incluida).
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file), scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); // el JPEG no tiene transparencia
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.82, 0.6, 0.4]) {
    const base64 = canvas.toDataURL('image/jpeg', quality).split(',')[1];
    if (base64.length * 0.75 <= MAX_IMAGE_BYTES) return base64;
  }
  throw new Error('image');
}

const errorOf = async (r: Response | null, p: Copy) =>
  p.errors[(await r?.json().catch(() => ({})))?.error] ?? (r?.status === 429 ? p.errors.wait : p.error);

// El nombre lo elige cada persona; la etiqueta la pone el servidor. El correo solo le llega a un admin.
const By = ({ by, locale }: { by: Comment; locale: Locale }) => <p className="fd-by"><strong>{by.author}</strong>{t[locale].roles[by.role] && <span className="fd-role">{t[locale].roles[by.role]}</span>} <time dateTime={by.createdAt}>{timeAgo(by.createdAt, locale, t[locale].now)}</time>{by.email && <span className="fd-mail">{by.email}</span>}</p>;

const Text = ({ text, mentions }: { text: string; mentions: Mention[] }) =>
  <p className="fd-text">{mentionSegments(text, mentions).map((s, i) => s.mention ? <strong key={i}>{s.text}</strong> : s.text)}</p>;

// Texto con menciones: al escribir @ sugiere a las personas del directorio (la lista se pide una vez).
function MentionBox({ id, label, rows, placeholder, value, onChange, p }: { id: string; label: string; rows: number; placeholder?: string; value: string; onChange: (v: string) => void; p: Copy }) {
  const [caret, setCaret] = useState(0);
  const box = useRef<HTMLTextAreaElement>(null);
  const at = mentionQueryAt(value, caret);
  const people = usePeople(!!at);
  const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const matches = at ? people.filter(x => plain(x.name).includes(plain(at.query)) && x.name !== at.query.trimEnd()).slice(0, 6) : [];
  const pick = (x: Mention) => {
    const end = at!.start + x.name.length + 2;
    onChange(`${value.slice(0, at!.start)}@${x.name} ${value.slice(caret)}`);
    setCaret(end);
    requestAnimationFrame(() => { box.current?.focus(); box.current?.setSelectionRange(end, end); });
  };
  return <div className="fd-box">
    <label className="sr-only" htmlFor={id}>{label}</label>
    <textarea ref={box} id={id} rows={rows} maxLength={MAX_TEXT} placeholder={placeholder} value={value}
      onChange={e => { onChange(e.target.value); setCaret(e.target.selectionStart); }} onSelect={e => setCaret(e.currentTarget.selectionStart)} />
    {matches.length > 0 && <ul className="fd-suggest" role="list" aria-label={p.people}>{matches.map(x => <li key={x.id}><button type="button" onClick={() => pick(x)}>@{x.name}</button></li>)}</ul>}
  </div>;
}
let peopleOnce: Promise<Mention[]> | null = null;
const loadPeople = (): Promise<Mention[]> => (peopleOnce ??= api('/api/feed/people').then(r => r.ok ? r.json() : Promise.reject()).then(d => d.people).catch(() => { peopleOnce = null; return []; }));
function usePeople(wanted: boolean) {
  const [people, setPeople] = useState<Mention[]>([]);
  useEffect(() => { if (wanted) loadPeople().then(setPeople); }, [wanted]);
  return people;
}
const mentionsOf = async (text: string) => (text.includes('@') ? (await loadPeople()).filter(x => isMentioned(text, x.name)).map(x => x.id) : []);

function Composer({ locale, onPost }: { locale: Locale; onPost: (post: Post) => void }) {
  const p = t[locale];
  const [text, setText] = useState('');
  const [image, setImage] = useState<{ base64: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const file = useRef<HTMLInputElement>(null);
  const clear = () => { setImage(null); if (file.current) file.current.value = ''; };
  const attach = async (f?: File) => {
    if (!f) return;
    setMsg(null);
    try { setImage({ base64: await shrink(f) }); } catch { clear(); setMsg({ text: p.errors.image, error: true }); }
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() && !image) { setMsg({ text: p.errors.text, error: true }); return; }
    setBusy(true); setMsg(null);
    const r = await api('/api/feed', 'POST', { text, mentions: await mentionsOf(text), image: image?.base64 }).catch(() => null);
    if (r?.ok) { onPost((await r.json()).post); setText(''); clear(); } else setMsg({ text: await errorOf(r, p), error: true });
    setBusy(false);
  };
  return <form className="fd-composer" onSubmit={submit}>
    <MentionBox id="fd-new" label={p.write} rows={3} placeholder={p.placeholder} value={text} onChange={setText} p={p} />
    {image && <div className="fd-preview"><img src={`data:image/jpeg;base64,${image.base64}`} alt="" /><button type="button" className="ac-link" onClick={clear}>{p.removeImage}</button></div>}
    <div className="fd-tools">
      <label className="ac-link fd-file">{p.image}<input ref={file} type="file" accept="image/*" className="sr-only" onChange={e => attach(e.target.files?.[0])} /></label>
      <span className="dir-muted" aria-label={p.left(MAX_TEXT - text.length)}>{MAX_TEXT - text.length}</span>
      <button type="submit" className="fd-solid" disabled={busy}>{busy ? p.sending : p.publish}</button>
    </div>
    <p className="dir-muted fd-small">{p.notice}</p>
    <Status msg={msg} />
  </form>;
}

function Thread({ post, open, locale, onChange }: { post: Post; open: boolean; locale: Locale; onChange: () => void }) {
  const p = t[locale];
  const [list, setList] = useState<Comment[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const load = useCallback(() => api(`/api/feed/${post.id}/comments`).then(r => r.ok ? r.json() : Promise.reject()).then(d => setList(d.comments)).catch(() => setMsg({ text: p.error, error: true })), [post.id]);
  useEffect(() => { load(); }, [load, post.comments]); // el contador cambia con cada refresco del feed
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true); setMsg(null);
    const r = await api(`/api/feed/${post.id}/comments`, 'POST', { text, mentions: await mentionsOf(text) }).catch(() => null);
    if (r?.ok) { setText(''); await load(); onChange(); } else setMsg({ text: await errorOf(r, p), error: true });
    setBusy(false);
  };
  const remove = async (id: string) => {
    if (!await ask(p.confirmComment, locale)) return;
    const r = await api(`/api/feed/comments/${id}`, 'DELETE').catch(() => null);
    if (r?.ok) { await load(); onChange(); } else setMsg({ text: p.error, error: true });
  };
  return <div className="fd-thread">
    {!list ? <p className="dir-muted">{msg?.text ?? p.loading}</p> : <ul role="list">{list.map(c => <li key={c.id}>
      <By by={c} locale={locale} />
      <Text text={c.text} mentions={c.mentions} />
      {c.canRemove && <button type="button" className="fd-quiet" onClick={() => remove(c.id)}>{p.remove}</button>}
    </li>)}</ul>}
    {open && <form onSubmit={submit}>
      <MentionBox id={`fd-c-${post.id}`} label={p.addComment} placeholder={p.addComment} rows={2} value={text} onChange={setText} p={p} />
      <button type="submit" className="fd-solid" disabled={busy}>{p.send}</button>
    </form>}
    <Status msg={msg} />
  </div>;
}

function PostCard({ post, open, locale, onChange, onRemove }: { post: Post; open: boolean; locale: Locale; onChange: () => void; onRemove: (id: string) => void }) {
  const p = t[locale];
  const [thread, setThread] = useState(false), [picker, setPicker] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const react = async (emoji: string) => {
    setPicker(false);
    const r = await api(`/api/feed/${post.id}/react`, 'POST', { emoji }).catch(() => null);
    if (r?.ok) { setMsg(null); onChange(); } else setMsg({ text: await errorOf(r, p), error: true });
  };
  const remove = async () => {
    if (!await ask(p.confirm, locale)) return;
    const r = await api(`/api/feed/${post.id}`, 'DELETE').catch(() => null);
    if (r?.ok) onRemove(post.id); else setMsg({ text: p.error, error: true });
  };
  return <article className="fd-post">
    <header><span className="dir-initials" aria-hidden="true">{initialsOf(post.author)}</span>
      <By by={post} locale={locale} />
      {post.canRemove && <button type="button" className="fd-quiet" onClick={remove}>{p.remove}</button>}
    </header>
    {post.text && <Text text={post.text} mentions={post.mentions} />}
    {post.image && <a href={post.image} target="_blank" rel="noreferrer"><img src={post.image} alt={p.photo(post.author)} loading="lazy" decoding="async" /></a>}
    <div className="fd-bar">
      {post.reactions.map(r => <button key={r.emoji} type="button" className="fd-chip" aria-pressed={r.mine} disabled={!open} onClick={() => react(r.emoji)}>{r.emoji} {r.count}</button>)}
      {open && <button type="button" className="fd-chip" aria-expanded={picker} onClick={() => setPicker(!picker)}>{p.react}</button>}
      <button type="button" className="fd-chip" aria-expanded={thread} onClick={() => setThread(!thread)}>{post.comments ? p.comments(post.comments) : p.comment}</button>
    </div>
    {picker && <div className="fd-bar" role="group" aria-label={p.react}>{REACTIONS.map(e => <button key={e} type="button" className="fd-chip" onClick={() => react(e)}>{e}</button>)}</div>}
    <Status msg={msg} />
    {thread && <Thread post={post} open={open} locale={locale} onChange={onChange} />}
  </article>;
}

export function Feed({ locale }: { locale: Locale }) {
  const p = t[locale];
  const [feed, setFeed] = useState<FeedData | 'loading' | 'login' | 'error'>('loading');
  const [admin, setAdmin] = useState(false);
  // Las páginas anteriores que ya se han cargado se conservan al refrescar la primera.
  const load = useCallback(async () => {
    const r = await api('/api/feed').catch(() => null);
    if (r?.status === 401) { setFeed('login'); return; }
    if (!r?.ok) { setFeed(f => (typeof f === 'object' ? f : 'error')); return; } // un fallo suelto no borra lo que ya se ve
    const fresh: FeedData = await r.json(), last = fresh.posts.at(-1)?.id;
    setFeed(f => {
      const older = typeof f === 'object' && last && fresh.more ? f.posts.filter(x => BigInt(x.id) < BigInt(last)) : [];
      return { ...fresh, posts: [...fresh.posts, ...older], more: older.length && typeof f === 'object' ? f.more : fresh.more };
    });
  }, []);
  useEffect(() => {
    load();
    api('me').then(async r => { if (r.ok) setAdmin((await r.json()).role === 'admin'); }).catch(() => {});
    const tick = () => { if (!document.hidden) load(); }, timer = setInterval(tick, EVERY_MS);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [load]);

  const patch = (change: (posts: Post[]) => Post[]) => setFeed(f => (typeof f === 'object' ? { ...f, posts: change(f.posts) } : f));
  const more = async () => {
    if (typeof feed !== 'object') return;
    const r = await api(`/api/feed?before=${feed.posts.at(-1)!.id}`).catch(() => null);
    if (!r?.ok) return;
    const older: FeedData = await r.json();
    setFeed(f => (typeof f === 'object' ? { ...f, posts: [...f.posts, ...older.posts.filter(x => !f.posts.some(y => y.id === x.id))], more: older.more } : f));
  };
  const date = (iso: string) => new Date(iso).toLocaleString(lang(locale), { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Madrid' });

  return <main id="main" className="cs ac wf dir fd">
    <SiteHeader locale={locale} page="feed" />
    <div className="dir-content fd-body">
      <h1>{p.title}</h1>
      {typeof feed !== 'object' ? <><p role="status">{p[feed]}</p>{feed === 'login' && <a className="ac-link" href={href(locale, 'login')}>{p.loginLink}</a>}</> : <>
        <div className="fd-side">
        {feed.open ? <Composer locale={locale} onPost={post => patch(posts => [post, ...posts.filter(x => x.id !== post.id)])} />
          : <p className="dir-muted">{Date.parse(feed.opensAt) > Date.now() ? p.opens(date(feed.opensAt)) : p.closed}</p>}
        {admin && <Schedule feed={feed} locale={locale} onSave={load} />}
        </div>
        <div className="fd-posts">
        {feed.posts.length === 0 && <p>{feed.open ? p.empty : p.emptyClosed}</p>}
        {feed.posts.map(post => <PostCard key={post.id} post={post} open={feed.open} locale={locale} onChange={load} onRemove={id => patch(posts => posts.filter(x => x.id !== id))} />)}
        {feed.more && <button type="button" className="ac-link" onClick={more}>{p.more}</button>}
        </div>
      </>}
    </div>
    <SiteFooter locale={locale} />
  </main>;
}

function Schedule({ feed, locale, onSave }: { feed: FeedData; locale: Locale; onSave: () => void }) {
  const p = t[locale];
  const [msg, setMsg] = useState<Msg>(null);
  // datetime-local va en la hora del dispositivo.
  const local = (iso: string) => { const d = new Date(iso); return iso ? new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : ''; };
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), iso = (k: string) => new Date(String(f.get(k))).toISOString();
    const r = await api('/api/feed/window', 'PUT', { opensAt: iso('from'), closesAt: iso('to') }).catch(() => null);
    if (r?.ok) { setMsg({ text: p.saved }); onSave(); } else setMsg({ text: r?.status === 400 ? p.badWindow : p.error, error: true });
  };
  return <details className="fd-schedule"><summary>{p.window}<svg className="dir-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5.5l5 5 5-5" /></svg></summary>
    <form onSubmit={save}>
      <label>{p.from}<input type="datetime-local" name="from" required defaultValue={local(feed.opensAt)} /></label>
      <label>{p.to}<input type="datetime-local" name="to" required defaultValue={local(feed.closesAt)} /></label>
      <button type="submit" className="fd-solid">{p.save}</button>
    </form>
    <Status msg={msg} />
  </details>;
}
