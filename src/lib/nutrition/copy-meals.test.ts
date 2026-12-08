import { describe, expect, it } from 'vitest';
import { dashboardFromLocal } from '@/lib/sync/dashboard';
import type { AppData } from '@/lib/sync/data';
import { entriesToCopy, lastFoodDay, suggestedDay } from './copy-meals';

const entry = (date: string, mealType: 'LUNCH' | 'DINNER', position: number) => ({ date, mealType, position });

describe('copiar comidas entre días', () => {
  it('se puede anotar hasta mañana', () => {
    expect(lastFoodDay('2026-12-31')).toBe('2027-01-01');
  });

  it('propone el día anterior para traer y hoy o mañana para pegar', () => {
    expect(suggestedDay('bring', '2026-12-08', '2026-12-08')).toBe('2026-12-07');
    expect(suggestedDay('send', '2026-12-05', '2026-12-08')).toBe('2026-12-08');
    expect(suggestedDay('send', '2026-12-08', '2026-12-08')).toBe('2026-12-09');
    expect(suggestedDay('send', '2026-12-09', '2026-12-08')).toBe('2026-12-08');
  });

  it('toma una comida o el día entero, en el orden en que se ve', () => {
    const entries = [entry('2026-12-07', 'LUNCH', 1), entry('2026-12-07', 'DINNER', 0), entry('2026-12-07', 'LUNCH', 0), entry('2026-12-06', 'LUNCH', 0)];
    const base = { fromDate: '2026-12-07', toDate: '2026-12-08', toMeal: null };
    expect(entriesToCopy(entries, { ...base, fromMeal: 'LUNCH' })).toEqual([entries[2], entries[0]]);
    expect(entriesToCopy(entries, { ...base, fromMeal: null })).toHaveLength(3);
  });

  it('lo pegado en mañana no cuenta en la semana hasta que llega el día', () => {
    const food = (date: string) => ({ date, mealType: 'LUNCH', kcal: 2000, proteinG: 150, carbsG: 0, fatG: 0 });
    const data = {
      profile: { timezone: 'UTC', weekStart: 1 },
      weights: [],
      nutrition: { target: { kcal: 2000, proteinG: 150, carbsG: 200, fatG: 60 }, entries: [food('2026-12-08'), food('2026-12-09')] },
    } as unknown as AppData;
    expect(dashboardFromLocal(data, null, new Date('2026-12-08T12:00:00Z')).progress.loggedDays).toBe(1);
  });
});
