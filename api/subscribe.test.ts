import { expect, test } from 'vitest';
import { confirmationHash, confirmationToken, resendCutoff, unsubscribeToken, verifyConfirmationToken, verifyUnsubscribeToken } from './subscribe';

test('validates newsletter tokens and calculates the resend cutoff', () => {
  const token = confirmationToken();
  const hash = confirmationHash(token);
  expect(token).toMatch(/^[a-f0-9]{64}$/);
  expect(hash).not.toBe(token);
  expect(verifyConfirmationToken(token, hash)).toBe(true);
  expect(verifyConfirmationToken(confirmationToken(), hash)).toBe(false);
  expect(verifyConfirmationToken(token, 'bad')).toBe(false);

  const id = 'c909f813-4bc8-4ed1-b943-1971aee4e9bb';
  const signed = unsubscribeToken(id, 'test-key');
  expect(verifyUnsubscribeToken(signed, 'test-key')).toBe(id);
  expect(verifyUnsubscribeToken(signed, 'another-key')).toBeNull();
  expect(verifyUnsubscribeToken(signed.slice(0, -1), 'test-key')).toBeNull();

  expect(resendCutoff(Date.parse('2026-12-05T18:00:00Z')).toISOString()).toBe('2026-12-04T18:00:00.000Z');
});
