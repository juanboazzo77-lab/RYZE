import { describe, expect, it, vi } from 'vitest';
import { hasDiets } from '@/lib/sync/progress';
import { nutritionSnapshot, type NutritionDb } from './nutrition-snapshot';

vi.mock('server-only', () => ({}));

const none = { findMany: async () => [], findFirst: async () => null };
const db = (plan: unknown) =>
  ({ nutritionTarget: none, foodEntry: none, food: none, meal: none, savedDiet: { findFirst: async () => (plan === undefined ? null : { plan }) } }) as unknown as NutritionDb;

const now = new Date('2026-12-26T15:00:00Z');
const plan = {
  meals: [{ type: 'LUNCH', title: 'Pollo', items: [{ name: 'Pollo', grams: 150, kcal: 240, proteinG: 45, carbsG: 0, fatG: 5, group: 'PROTEIN' }] }],
  shoppingList: ['Pollo'],
};

describe('mi dieta en lo que baja al teléfono', () => {
  it('viajan sólo las comidas y sus valores', async () => {
    const snap = await nutritionSnapshot(db(plan), 'America/Argentina/Buenos_Aires', now);
    expect(snap.diet).toEqual({ meals: [{ type: 'LUNCH', items: [{ name: 'Pollo', grams: 150, kcal: 240, proteinG: 45, carbsG: 0, fatG: 5 }] }] });
  });

  it('sin dieta, o con una ilegible, va null', async () => {
    expect((await nutritionSnapshot(db(undefined), 'UTC', now)).diet).toBeNull();
    expect((await nutritionSnapshot(db({ meals: 'roto' }), 'UTC', now)).diet).toBeNull();
  });

  it('el permiso de dietas se corta cuando termina la prueba, también sin señal', () => {
    expect(hasDiets({ advancedStats: true, diets: true, until: '2026-12-27T00:00:00Z' }, now)).toBe(true);
    expect(hasDiets({ advancedStats: true, diets: true, until: '2026-12-26T00:00:00Z' }, now)).toBe(false);
    expect(hasDiets({ advancedStats: false, diets: true, until: null }, now)).toBe(true);
    expect(hasDiets({ advancedStats: false, until: null }, now)).toBe(false);
    expect(hasDiets(undefined, now)).toBe(false);
  });
});
