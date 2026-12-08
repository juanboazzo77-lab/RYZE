import { describe, expect, it } from 'vitest';
import { getDictionary } from '@/i18n';
import { LOCALES } from '@/i18n/config';
import { levelFromLocal } from '@/lib/sync/level';
import type { AppData } from '@/lib/sync/data';
import { LEVELS, levelFor, levelFromDays } from './levels';

describe('niveles', () => {
  it('arranca en el nivel 1 y sube al llegar justo al puntaje', () => {
    expect(levelFor(0)).toMatchObject({ level: 1, remaining: 150, pct: 0 });
    expect(levelFor(149)).toMatchObject({ level: 1, remaining: 1 });
    expect(levelFor(150)).toMatchObject({ level: 2, nextXp: 500, remaining: 350, pct: 0 });
    expect(levelFor(325).pct).toBe(50);
  });

  it('el último nivel no tiene siguiente', () => {
    expect(levelFor(999_999)).toMatchObject({ level: LEVELS.length, nextXp: null, remaining: 0, pct: 100 });
  });

  it('cuenta cada día una sola vez y no cuenta los días futuros', () => {
    const state = levelFromDays(
      { trained: ['2026-01-01', '2026-01-01'], food: ['2026-01-01', '2026-01-02', '2026-01-09'], weigh: ['2026-01-02'], achievements: 2 },
      '2026-01-02',
    );
    expect(state.xp).toBe(100 + 2 * 20 + 10 + 2 * 50);
  });

  it('cada idioma tiene un nombre por nivel', () => {
    for (const locale of LOCALES) expect(getDictionary(locale).levels.names).toHaveLength(LEVELS.length);
  });
});

describe('nivel en el teléfono', () => {
  const data = {
    weights: [{ date: '2026-01-02', weightKg: 80, note: null }],
    nutrition: { entries: [{ date: '2026-01-02' }] },
    trainedDays: ['2026-01-01'],
    loggedDays: { food: ['2025-01-01'], weigh: ['2026-01-02'] },
    achievements: [{ unlockedAt: '2026-01-01T10:00:00Z' }, { unlockedAt: null }],
  } as unknown as AppData;

  it('suma lo bajado del servidor con lo anotado sin señal, sin repetir días', () => {
    expect(levelFromLocal(data, '2026-01-02')?.xp).toBe(100 + 2 * 20 + 10 + 50);
  });

  it('no muestra nada hasta tener el historial completo', () => {
    expect(levelFromLocal({ ...data, loggedDays: undefined }, '2026-01-02')).toBeNull();
  });
});
