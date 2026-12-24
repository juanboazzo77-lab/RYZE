import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearPlanBuilding, markPlanBuilding, PLAN_BUILD_FORGET_MS, planBuildingSince } from './plan-building';

describe('la primera rutina en camino', () => {
  beforeEach(() => {
    const saved = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => saved.get(k) ?? null,
        setItem: (k: string, v: string) => void saved.set(k, v),
        removeItem: (k: string) => void saved.delete(k),
      },
    });
  });

  it('se anota una sola vez y no reinicia el reloj', () => {
    expect(planBuildingSince(1000)).toBeNull();
    expect(markPlanBuilding(1000)).toBe(true);
    expect(markPlanBuilding(9000)).toBe(false);
    expect(planBuildingSince(9000)).toBe(1000);
  });
  it('se olvida al aceptar o descartar, y sola a los dos días', () => {
    markPlanBuilding(1000);
    expect(planBuildingSince(1000 + PLAN_BUILD_FORGET_MS)).toBeNull();
    clearPlanBuilding();
    expect(planBuildingSince(2000)).toBeNull();
  });
});
