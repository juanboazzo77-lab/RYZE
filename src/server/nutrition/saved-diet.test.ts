import { beforeEach, describe, expect, it, vi } from 'vitest';
import { assertOperationAllowed, USER_MODELS } from '@/server/user-db-guard';

const table = vi.hoisted(() => ({ rows: [] as Array<{ userId: string; plan: unknown }>, asked: [] as string[] }));

vi.mock('server-only', () => ({}));
vi.mock('@/server/user-db', () => ({
  forUser: (userId: string) => {
    table.asked.push(userId);
    const mine = () => table.rows.filter((r) => r.userId === userId);
    return {
      savedDiet: {
        findFirst: async () => mine()[0] ?? null,
        deleteMany: async () => {
          table.rows = table.rows.filter((r) => r.userId !== userId);
        },
        create: async ({ data }: { data: { userId: string; plan: unknown } }) => {
          table.rows.push(data);
        },
      },
    };
  },
}));

const { readDiet, saveDiet } = await import('./saved-diet');

const plan = {
  meals: [{ type: 'LUNCH' as const, title: 'Pollo con arroz', items: [{ name: 'Pollo', grams: 150, kcal: 240, proteinG: 45, carbsG: 0, fatG: 5 }] }],
  shoppingList: ['Pollo'],
};

beforeEach(() => {
  table.rows = [];
});

describe('mi dieta guardada', () => {
  it('es una tabla de la persona', () => {
    expect(USER_MODELS.has('SavedDiet')).toBe(true);
    expect(() => assertOperationAllowed('SavedDiet', 'upsert')).toThrow();
  });

  it('guardar pisa la anterior y sólo toca la de esa persona', async () => {
    table.rows = [{ userId: 'otra', plan }];
    await saveDiet('yo', plan);
    await saveDiet('yo', { ...plan, notes: 'nueva' });
    expect(table.rows.map((r) => r.userId)).toEqual(['otra', 'yo']);
    expect((await readDiet('yo'))?.notes).toBe('nueva');
  });

  it('sin dieta, o con una que no se entiende, no hay dieta', async () => {
    expect(await readDiet('yo')).toBeNull();
    table.rows = [{ userId: 'yo', plan: { meals: 'algo viejo' } }];
    expect(await readDiet('yo')).toBeNull();
  });
});
