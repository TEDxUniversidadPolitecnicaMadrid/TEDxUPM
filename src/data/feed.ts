// Feed en directo (WP-11). Contrato compartido por la API (api/feed.ts) y la web (/:lang/feed/).
// Menciones: adaptadas de HackSpain 2026 (MIT, ver THIRD_PARTY_NOTICES.md).
export const MAX_TEXT = 500;
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const REACTIONS = ['👍', '❤️', '😂', '🔥', '🚀', '👀', '🎉', '👏'];

export type Mention = { id: string; name: string };
// `role`: el que da acceso, calculado en el servidor (el nombre lo elige cada persona). `email`: solo lo recibe un admin.
export type Comment = { id: string; author: string; role: 'attendee' | 'speaker' | 'staff' | 'admin'; email?: string; text: string; mentions: Mention[]; createdAt: string; canRemove: boolean };
export type Post = Comment & { image: string | null; comments: number; reactions: { emoji: string; count: number; mine: boolean }[] };
export type Feed = { posts: Post[]; more: boolean; open: boolean; opensAt: string; closesAt: string };

/** Dónde aparece `@name` como palabra completa, no como principio de otra más larga. */
function mentionIndex(text: string, name: string, from = 0): number {
  let index = text.indexOf(`@${name}`, from);
  while (index !== -1) {
    const next = text.slice(index + name.length + 1);
    if (!/^[\p{L}\p{N}_]/u.test(next)) return index;
    index = text.indexOf(`@${name}`, index + 1);
  }
  return -1;
}

export const isMentioned = (text: string, name: string) => !!name && mentionIndex(text, name) !== -1;

/** El texto cortado en cada `@nombre`; primero los nombres largos, para que «Ana» no se coma a «Ana María». */
export function mentionSegments(text: string, mentions: Mention[]): { text: string; mention?: Mention }[] {
  const taken: { start: number; end: number; mention: Mention }[] = [];
  for (const mention of [...mentions].sort((a, b) => b.name.length - a.name.length)) {
    if (!mention.name) continue;
    for (let i = mentionIndex(text, mention.name); i !== -1; i = mentionIndex(text, mention.name, i + 1)) {
      const end = i + mention.name.length + 1;
      if (!taken.some(s => i < s.end && end > s.start)) taken.push({ start: i, end, mention });
    }
  }
  const out: { text: string; mention?: Mention }[] = [];
  let cursor = 0;
  for (const { start, end, mention } of taken.sort((a, b) => a.start - b.start)) {
    if (start > cursor) out.push({ text: text.slice(cursor, start) });
    out.push({ text: text.slice(start, end), mention });
    cursor = end;
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor) });
  return out;
}

/** Lo que se está escribiendo tras la última `@`, justo antes del cursor. Los nombres llevan espacios, así que llega hasta el cursor. */
export function mentionQueryAt(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret), start = before.lastIndexOf('@');
  if (start === -1 || (start > 0 && /[\p{L}\p{N}_]/u.test(before[start - 1]))) return null;
  const query = before.slice(start + 1);
  return query.includes('\n') || query.startsWith(' ') || query.split(' ').length > 3 ? null : { start, query };
}
