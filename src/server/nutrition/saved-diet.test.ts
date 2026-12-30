import { beforeEach, describe, expect, it, vi } from 'vitest';
import { assertOperationAllowed, USER_MODELS } from '@/server/user-db-guard';

const table = vi.hoisted(() => ({ rows: [] as Array<{ userId: string; plan: unknown }>, asked: [] as string[], createFails: false }));

vi.mock('server-only', () => ({}));

/** Como una consulta de Prisma: no corre hasta que se la espera o entra en una tanda. */
function lazy(run: () => Promise<void>) {
  return { then: (ok: () => void, ko: (e: unknown) => void) => run().then(ok, ko) };
}
vi.mock('@/server/user-db', () => ({
  forUser: (userId: string) => {
    table.asked.push(userId);
    const mine = () => table.rows.filter((r) => r.userId === userId);
    return {
      // Como la base: si algo de la tanda falla, no queda nada hecho.
      $transaction: async (ops: Array<PromiseLike<void>>) => {
        const before = [...table.rows];
        try {
          for (const op of ops) await op;
        } catch (e) {
          table.rows = before;
          throw e;
        }
      },
      savedDiet: {
        findFirst: async () => mine()[0] ?? null,
        deleteMany: () =>
          lazy(async () => {
            table.rows = table.rows.filter((r) => r.userId !== userId);
          }),
        create: ({ data }: { data: { userId: string; plan: unknown } }) =>
          lazy(async () => {
            if (table.createFails) throw new Error('sin base');
            table.rows.push(data);
          }),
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
  table.createFails = false;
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

  it('si guardar la nueva falla, queda la anterior', async () => {
    await saveDiet('yo', plan);
    table.createFails = true;
    await expect(saveDiet('yo', { ...plan, notes: 'nueva' })).rejects.toThrow();
    expect((await readDiet('yo'))?.meals).toHaveLength(1);
  });

  it('sin dieta, o con una que no se entiende, no hay dieta', async () => {
    expect(await readDiet('yo')).toBeNull();
    table.rows = [{ userId: 'yo', plan: { meals: 'algo viejo' } }];
    expect(await readDiet('yo')).toBeNull();
  });
});
