import { describe, expect, it } from 'vitest';
import type { AppData } from './data';
import { dashboardFromLocal } from './dashboard';

const profile = { name: 'Ana', email: 'a@example.com', timezone: 'America/Argentina/Buenos_Aires', unitSystem: 'METRIC' as const, weekStart: 1, locale: 'ES' };
/** Miércoles 25/11/2026 a las 22:00 en Argentina (ya jueves en hora universal). */
const now = new Date('2026-11-26T01:00:00.000Z');

const food = (date: string, kcal: number) => ({ date, kcal, proteinG: 160, carbsG: 200, fatG: 60 });
const done = (id: string, finishedAt: string) => ({ id, name: `Entreno ${id}`, finishedAt, durationSeconds: 100, perceivedEffort: null, records: [], exercises: [] });
const exercise = { id: 'x', exerciseId: 'e', name: 'Sentadilla', type: 'STRENGTH' as const, primaryMuscle: 'QUADS', targetSets: 3, targetRepsMin: 8, targetRepsMax: 10, targetRir: 2, restSeconds: 90, targetDurationSec: null, targetDistanceMeters: null, notes: null };

const data = (over: Partial<AppData> = {}): AppData => ({
  profile,
  weights: [
    { date: '2026-11-25', weightKg: 80, note: null },
    { date: '2026-11-18', weightKg: 81, note: null },
    { date: '2026-10-01', weightKg: 90, note: null },
  ],
  nutrition: { since: '2026-10-01', target: { kcal: 2000, proteinG: 150, carbsG: 220, fatG: 70 }, foods: [], meals: [], entries: [food('2026-11-25', 1000.4), food('2026-11-25', 1000.4), food('2026-11-23', 500)] as never },
  training: {
    plan: { id: 'p', name: 'Rutina', weekShift: 0, weekShiftStart: null, days: [{ id: 'd1', name: 'Pierna', weekday: 3, exercises: [exercise] }] },
    recentWorkouts: [],
    past: [done('a', '2026-11-24T20:00:00.000Z'), done('b', '2026-11-20T20:00:00.000Z')],
  },
  trainedDays: ['2026-11-20', '2026-11-24'],
  ...over,
});

describe('el inicio calculado en el teléfono', () => {
  it('usa el día de la persona, no el de la hora universal', () => {
    const d = dashboardFromLocal(data(), null, now);
    expect(d.todayISO).toBe('2026-11-25');
    expect(d.nutrition.consumed.kcal).toBe(2001);
  });

  it('muestra lo que toca hoy y, con uno abierto, ése', () => {
    expect(dashboardFromLocal(data(), null, now).training).toMatchObject({ kind: 'planned', name: 'Pierna', exerciseCount: 1, estMinutes: 45 });
    const open = dashboardFromLocal(data(), { workoutId: 'w', name: 'Abierto', exerciseCount: 4 }, now);
    expect(open.training).toMatchObject({ kind: 'workout', status: 'ACTIVE', name: 'Abierto' });
  });

  it('si ya entrenó hoy, lo da por hecho', () => {
    const base = data();
    const trained = data({ training: { ...base.training!, past: [done('hoy', '2026-11-26T00:30:00.000Z'), ...base.training!.past!] } });
    expect(dashboardFromLocal(trained, null, now).training).toMatchObject({ kind: 'workout', status: 'COMPLETED', name: 'Entreno hoy' });
  });

  it('cuenta la semana, la racha, el peso y el cumplimiento', () => {
    const d = dashboardFromLocal(data(), null, now);
    expect(d.progress.weekWorkouts).toBe(1);
    expect(d.progress.streak).toBe(1);
    expect(d.progress.weekWorkoutTarget).toBe(3);
    expect(d.progress).toMatchObject({ loggedDays: 2, adherentDays: 1, adherencePct: 50 });
    expect(d.weight).toMatchObject({ currentKg: 80, weeklyChangeKg: -1, loggedToday: true });
  });

  it('funciona con una cuenta sin nada cargado', () => {
    const d = dashboardFromLocal({ profile, weights: [] }, null, now);
    expect(d).toMatchObject({ hasPlan: false, training: { kind: 'none' }, nutrition: { target: null }, weight: { currentKg: null } });
  });
});
