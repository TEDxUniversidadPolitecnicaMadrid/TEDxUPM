import { describe, expect, it } from 'vitest';
import { mentionQueryAt, mentionSegments } from '../src/data/feed.js';
import { cleanText, imageOf, keepMentions } from './_feed.js';

const ana = { id: '1', name: 'Ana' }, anaMaria = { id: '2', name: 'Ana María' };
describe('menciones', () => {
  it('«Ana» no se come a «Ana María» ni a «Anabel»', () => expect(mentionSegments('@Ana María y @Ana, no @Anabel', [ana, anaMaria]).filter(s => s.mention).map(s => s.mention!.id)).toEqual(['2', '1']));
  it('se quedan las que siguen en el texto', () => expect(keepMentions('hola @Ana', ['1', '2'], [ana, anaMaria])).toEqual([ana]));
  it('detecta lo que se escribe tras la @, no un correo', () => {
    expect(mentionQueryAt('hola @An', 8)).toEqual({ start: 5, query: 'An' });
    expect(mentionQueryAt('yo@upm', 6)).toBeNull();
  });
});
it('el texto admite emojis compuestos y saltos, no marcas de dirección', () => {
  expect(cleanText(' 👩‍🚀\r\nhola ')).toBe('👩‍🚀\nhola');
  expect(cleanText('a\u202eb')).toBeNull();
});
it('solo JPEG, y sin metadatos ni nada detrás de la imagen', () => {
  const segment = (marker: number, body: string) => Buffer.concat([Buffer.from([0xff, marker, 0, body.length + 2]), Buffer.from(body)]);
  const sof = (side: number) => Buffer.from([0xff, 0xc0, 0, 9, 8, side >> 8, side & 255, 0, 1, 0, 0]);
  const parts = (exif: boolean, size = sof(1600)) => Buffer.concat([Buffer.from([0xff, 0xd8]), segment(0xe0, 'JFIF'), ...(exif ? [segment(0xe1, 'Exif GPS'), segment(0xfe, 'nota')] : []),
    size, segment(0xda, 'x'), Buffer.from([1, 2, 0xff, 0, 3, 0xff, 0xd9]), ...(exif ? [Buffer.from('GPS')] : [])]);
  expect(imageOf(parts(true).toString('base64'))).toEqual(parts(false));
  for (const size of [sof(5000), Buffer.alloc(0)]) expect(imageOf(parts(false, size).toString('base64'))).toBeNull(); // enorme o sin medidas
  for (const bad of ['', 'GIF89a...', '<svg>']) expect(imageOf(Buffer.from(bad).toString('base64'))).toBeNull();
  expect(imageOf(parts(true).subarray(0, 12).toString('base64'))).toBeNull(); // cortada
});
