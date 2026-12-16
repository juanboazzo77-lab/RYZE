const DAY_MS = 86_400_000;

/** Días enteros desde el alta de la cuenta. */
export function accountAgeDays(createdAt: Date | string | null | undefined, now: Date = new Date()): number {
  if (!createdAt) return Number.POSITIVE_INFINITY;
  const ms = new Date(createdAt).getTime();
  return Number.isFinite(ms) ? Math.max(0, Math.floor((now.getTime() - ms) / DAY_MS)) : Number.POSITIVE_INFINITY;
}

/** La revisión semanal no tiene sentido hasta que pasó una semana desde el alta. */
export const CHECKIN_MIN_AGE_DAYS = 7;
/** El aviso de completar el perfil de coaching espera al segundo día: el primero ya contestó el registro. */
export const COACH_NUDGE_MIN_AGE_DAYS = 2;
