/**
 * La primera rutina se arma en el servidor mientras la persona ya está usando la app. Acá sólo queda anotado desde
 * cuándo, para que el inicio y la pantalla de la rutina la esperen en vez de ofrecer armar otra.
 */
export const PLAN_BUILD_KEY = 'forza:plan-building';
/** Pasado esto sin borrador se da por fallada y se ofrece armarla de nuevo (suele tardar un minuto). */
export const PLAN_BUILD_SLOW_MS = 4 * 60_000;
/** Lo anotado hace más que esto ya no cuenta. */
export const PLAN_BUILD_FORGET_MS = 48 * 3_600_000;

export function planBuildingSince(now = Date.now()): number | null {
  try {
    const since = Number(window.localStorage.getItem(PLAN_BUILD_KEY) ?? 0);
    return since > 0 && now - since < PLAN_BUILD_FORGET_MS ? since : null;
  } catch {
    return null;
  }
}

/** Devuelve true si recién queda anotada (para no contarla ni reiniciar el reloj dos veces). */
export function markPlanBuilding(now = Date.now()): boolean {
  if (planBuildingSince(now)) return false;
  try {
    window.localStorage.setItem(PLAN_BUILD_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}

export function clearPlanBuilding(): void {
  try {
    window.localStorage.removeItem(PLAN_BUILD_KEY);
  } catch {
    /* sin almacenamiento no hay nada anotado */
  }
}
