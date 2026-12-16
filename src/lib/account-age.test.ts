import { describe, expect, it } from 'vitest';
import { accountAgeDays } from './account-age';

describe('accountAgeDays', () => {
  const now = new Date('2026-12-20T12:00:00Z');
  it('cuenta días enteros', () => {
    expect(accountAgeDays(new Date('2026-12-20T08:00:00Z'), now)).toBe(0);
    expect(accountAgeDays(new Date('2026-12-19T11:00:00Z'), now)).toBe(1);
    expect(accountAgeDays('2026-12-13T12:00:00Z', now)).toBe(7);
  });
  it('sin fecha se toma como cuenta vieja', () => {
    expect(accountAgeDays(null, now)).toBe(Number.POSITIVE_INFINITY);
    expect(accountAgeDays(undefined, now)).toBe(Number.POSITIVE_INFINITY);
  });
});
