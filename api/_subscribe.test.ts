import { expect, test } from 'vitest';
import { confirmationHash, confirmationToken, unsubscribeToken, verifyUnsubscribeToken } from './subscribe';

test('generates confirmation tokens and validates unsubscribe tokens', () => {
  const token = confirmationToken();
  const hash = confirmationHash(token);
  expect(token).toMatch(/^[a-f0-9]{64}$/);
  expect(hash).not.toBe(token);
  expect(confirmationHash(token)).toBe(hash);

  const id = 'c909f813-4bc8-4ed1-b943-1971aee4e9bb';
  const signed = unsubscribeToken(id, 'test-key');
  expect(verifyUnsubscribeToken(signed, 'test-key')).toBe(id);
  expect(verifyUnsubscribeToken(signed, 'another-key')).toBeNull();
  expect(verifyUnsubscribeToken(signed.slice(0, -1), 'test-key')).toBeNull();
});
