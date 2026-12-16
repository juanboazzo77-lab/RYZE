import { describe, expect, it } from 'vitest';
import { getDictionary } from '@/i18n';
import { LOCALES } from '@/i18n/config';
import { levelFromLocal } from '@/lib/sync/level';
import type { AppData } from '@/lib/sync/data';
import { countImprovements, LEVELS, levelFor, levelFromDays } from './levels';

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
      { trained: ['2026-01-01', '2026-01-01'], food: ['2026-01-01', '2026-01-02', '2026-01-09'], weigh: ['2026-01-02'], achievements: 2, records: 3 },
      '2026-01-02',
    );
    expect(state.xp).toBe(100 + 2 * 20 + 10 + 2 * 50 + 3 * 30);
  });

  const record = (exerciseId: string, type: string, value: number, day: string) => ({ exerciseId, type, value, day, achievedAt: new Date(`${day}T12:00:00Z`) });

  it('la primera marca de un ejercicio es el punto de partida; superarla suma una vez por ejercicio y día', () => {
    expect(
      countImprovements([
        record('banca', 'MAX_WEIGHT', 65, '2026-01-08'),
        record('banca', 'MAX_WEIGHT', 60, '2026-01-01'),
        record('banca', 'MAX_REPS', 8, '2026-01-01'),
        record('banca', 'MAX_REPS', 10, '2026-01-08'),
      ]),
    ).toBe(1);
  });

  it('no suma el volumen ni una marca repetida, y tiene tope por día', () => {
    const base = ['a', 'b', 'c', 'd', 'e'].map((e) => record(e, 'MAX_WEIGHT', 10, '2026-01-01'));
    const better = ['a', 'b', 'c', 'd', 'e'].map((e) => record(e, 'MAX_WEIGHT', 20, '2026-01-02'));
    expect(countImprovements([...base, ...better])).toBe(3);
    expect(countImprovements([...base, ...base, record('a', 'MAX_VOLUME', 1, '2026-01-01'), record('a', 'MAX_VOLUME', 9, '2026-01-02')])).toBe(0);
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
    levelHistory: { food: ['2025-01-01'], weigh: ['2026-01-02'], records: 2 },
    achievements: [{ unlockedAt: '2026-01-01T10:00:00Z' }, { unlockedAt: null }],
  } as unknown as AppData;

  it('suma lo bajado del servidor con lo anotado sin señal, sin repetir días', () => {
    expect(levelFromLocal(data, '2026-01-02')?.xp).toBe(100 + 2 * 20 + 10 + 50 + 2 * 30);
  });

  it('no muestra nada hasta tener el historial completo', () => {
    expect(levelFromLocal({ ...data, levelHistory: undefined }, '2026-01-02')).toBeNull();
  });
});

describe('Primera semana', () => {
  it('completarla suma 150 XP: justo el nivel 2', () => {
    const none = levelFromDays({ trained: [], food: [], weigh: [], achievements: 0, records: 0 }, '2026-12-20');
    const done = levelFromDays({ trained: [], food: [], weigh: [], achievements: 0, records: 0, firstWeek: true }, '2026-12-20');
    expect(none.level).toBe(1);
    expect(done.xp).toBe(150);
    expect(done.level).toBe(2);
  });
});
