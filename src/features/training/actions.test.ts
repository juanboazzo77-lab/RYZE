import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/navigation', () => ({ redirect: () => {} }));
vi.mock('@/server/context', () => ({ requireUser: async () => ({ userId: 'yo', profile: { id: 'yo' } }) }));
vi.mock('@/server/db', () => ({ prisma: {} }));
vi.mock('@/server/user-db', () => ({
  forUser: () => ({
    workoutPlan: { findFirst: async () => ({ id: 'plan' }) },
    planDay: {
      count: async () => 2,
      create: async ({ data }: { data: { name: string } }) => ({ id: 'dia-nuevo', ...data }),
    },
  }),
}));

import { addPlanDay } from './actions';

describe('addPlanDay', () => {
  it('devuelve el día creado, para que el editor lo pueda abrir', async () => {
    const res = await addPlanDay({ planId: '00000000-0000-4000-8000-000000000001', name: 'Día nuevo' });
    expect(res).toEqual({ ok: true, data: { id: 'dia-nuevo' } });
  });
});
