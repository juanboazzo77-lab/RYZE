import { describe, expect, it } from 'vitest';
import { isChristmasSeason, isHolidayDay } from './dates';

describe('isChristmasSeason', () => {
  it('va del 1 de diciembre al 8 de enero inclusive', () => {
    expect(isChristmasSeason(new Date(2026, 11, 1, 0, 0))).toBe(true);
    expect(isChristmasSeason(new Date(2026, 11, 31, 23, 59))).toBe(true);
    expect(isChristmasSeason(new Date(2027, 0, 8, 23, 59))).toBe(true);
  });
  it('fuera de esas fechas no se ve', () => {
    expect(isChristmasSeason(new Date(2026, 10, 30, 23, 59))).toBe(false);
    expect(isChristmasSeason(new Date(2027, 0, 9, 0, 0))).toBe(false);
    expect(isChristmasSeason(new Date(2027, 5, 15))).toBe(false);
  });
});

describe('isHolidayDay', () => {
  it('sólo el 24, 25 y 31 de diciembre y el 1 de enero', () => {
    for (const d of [new Date(2026, 11, 24), new Date(2026, 11, 25, 23, 59), new Date(2026, 11, 31), new Date(2027, 0, 1)]) {
      expect(isHolidayDay(d)).toBe(true);
    }
    for (const d of [new Date(2026, 11, 23), new Date(2026, 11, 26), new Date(2026, 11, 30), new Date(2027, 0, 2), new Date(2027, 0, 6)]) {
      expect(isHolidayDay(d)).toBe(false);
    }
  });
});
