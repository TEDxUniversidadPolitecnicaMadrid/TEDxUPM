// Pase con QR (WP-06): imagen, correo y CSV. El QR lleva solo `pass_token`, que no se puede adivinar ni fabricar.
import { toBuffer, toString } from 'qrcode';
import { Resend } from 'resend';
import { event } from '../src/data/event.js';
import { query } from './_db.js';

export type PassStatus = 'valid' | 'used' | 'revoked';
export const statusOf = (p: { revoked_at: unknown; checked_in_at: unknown }): PassStatus => (p.revoked_at ? 'revoked' : p.checked_in_at ? 'used' : 'valid');

export const qrSvg = (token: string, margin = 2) => toString(token, { type: 'svg', margin, errorCorrectionLevel: 'M' });

const escapeHtml = (v: string) => v.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export function passEmail(name: string | null) {
  const hi = name ? ` ${name}` : '', url = `https://${event.domain}`;
  const es = [`Hola${hi}:`, `Este es tu pase para ${event.name}, el 26 de febrero de 2027 en la ETSII (${event.address.replace(' · ', ', ')}).`,
    'Enseña el QR en la entrada, desde el móvil o impreso. Es personal y solo vale para una entrada: no lo compartas.', `También lo tienes en tu cuenta: ${url}/es/cuenta/`];
  const en = [`Hello${hi},`, `This is your pass for ${event.name}, on 26 February 2027 at ETSII (${event.address.replace(' · ', ', ')}).`,
    'Show the QR code at the door, on your phone or printed. It is personal and valid for one entry: do not share it.', `You can also find it in your account: ${url}/en/cuenta/`];
  const block = (lines: string[]) => lines.map(l => `<p style="margin:0 0 12px">${escapeHtml(l)}</p>`).join('');
  return {
    subject: `Tu pase · Your pass · ${event.name}`,
    text: `${es.join('\n\n')}\n\n———\n\n${en.join('\n\n')}\n\nEl QR va adjunto (pase.png). The QR code is attached (pase.png).`,
    html: `<div style="font:16px/1.5 Arial,sans-serif;color:#000;background:#fff;max-width:520px">${block(es)}<p style="margin:24px 0"><img src="cid:pase" width="280" height="280" alt="Código QR de tu pase · Your pass QR code" style="display:block"></p>${block(en)}</div>`,
  };
}

// Envía el pase y apunta la fecha. `stop`: fallo general (cupo, ritmo, red), no sirve seguir con otros; `rejected`: solo falla este.
// Nunca lanza ni registra datos personales.
export async function sendPass(id: string): Promise<'sent' | 'rejected' | 'stop'> {
  try {
    const [pass] = await query<{ email: string; name: string | null; pass_token: string }>(
      'select email, name, pass_token from invitations where id = $1 and revoked_at is null', [id]);
    if (!pass) return 'rejected';
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: `${event.name} <${process.env.SENDER_EMAIL}>`, to: pass.email, ...passEmail(pass.name),
      attachments: [{ filename: 'pase.png', content: await toBuffer(pass.pass_token, { width: 560, margin: 2 }), contentId: 'pase' }],
    });
    if (error) {
      console.error('pass.send', { id, error: error.name });
      if (error.name !== 'validation_error' && error.name !== 'invalid_parameter') return 'stop';
      await query('update invitations set pass_failed_at = now() where id = $1', [id]); // al final de la cola en el próximo lote
      return 'rejected';
    }
    await query('update invitations set pass_sent_at = now(), pass_failed_at = null where id = $1 and pass_token = $2', [id, pass.pass_token]);
    return 'sent';
  } catch (e) {
    console.error('pass.send', { id, error: e instanceof Error ? e.name : 'error' });
    return 'stop';
  }
}

// CSV para Excel en español: punto y coma, BOM y sin fórmulas (una celda que empieza por = + - @ se ejecutaría al abrirlo).
const cell = (v: unknown) => {
  const s = String(v ?? '');
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`;
};
export const toCsv = (rows: unknown[][]) => `\ufeff${rows.map(r => r.map(cell).join(';')).join('\r\n')}\r\n`;
