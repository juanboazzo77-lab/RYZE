import 'server-only';
import type { Entitlement, EntitlementTier } from '@prisma/client';
import { GYM_LIMITS, TIER_LIMITS, TRIAL_DAYS, TRIAL_LIMITS, showAds, type Feature, type TierLimits } from '@/lib/plans/limits';

/**
 * Modelo freemium de 4 planes. La fuente de verdad de qué puede hacer cada
 * tier vive acá. FREE es una prueba gratis por `TRIAL_DAYS` a partir del alta
 * de la cuenta (`entitlement.createdAt`): durante esos días tiene acceso
 * completo (todo lo de COACH, ver `TRIAL_LIMITS`) para que pueda probar todo
 * a fondo. Pasado ese plazo, si el usuario no pasó a BASIC/PRO/COACH, queda
 * bloqueado del todo para IA (ver `TIER_LIMITS.FREE` y `isInTrial`) — y si sí
 * pagó, se le respeta exactamente lo que le corresponde a ese tier.
 *
 * COACH es el plan más top: todo lo de PRO + el perfil de coaching
 * (`src/features/coach-profile`) y la individualización 100% a medida que la
 * IA arma a partir de esos datos (`coach_profile`, ver `buildUserContextBlock`).
 */

export { GYM_LIMITS, TIER_LIMITS, TRIAL_DAYS, TRIAL_LIMITS, showAds, type Feature, type TierLimits };

/** Lo que hace falta del entitlement para saber si está en prueba. */
export type TrialInfo = Pick<Entitlement, 'tier' | 'createdAt'> & {
  /** El acceso viene de un gimnasio (no de un plan pago): rigen los límites de GYM_LIMITS. */
  gymAccess?: boolean;
  /** Días regalados por invitar: extienden la prueba más allá de los `TRIAL_DAYS`. */
  bonusUntil?: Date | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Fin de la prueba: los `TRIAL_DAYS` desde el alta o, si es posterior, los días regalados. */
function trialEndMs(entitlement: TrialInfo): number {
  const base = entitlement.createdAt.getTime() + TRIAL_DAYS * DAY_MS;
  return Math.max(base, entitlement.bonusUntil?.getTime() ?? 0);
}

/** Cuándo se termina la prueba gratis, para quien está en ella. Null si no está en prueba. */
export function trialEndsAt(entitlement: TrialInfo): Date | null {
  return !entitlement.gymAccess && isInTrial(entitlement) ? new Date(trialEndMs(entitlement)) : null;
}

/** ¿La cuenta FREE todavía está dentro de la ventana de prueba gratis? */
export function isInTrial(entitlement: TrialInfo): boolean {
  if (entitlement.tier !== 'FREE') return false;
  return Date.now() < trialEndMs(entitlement);
}

/** Días de prueba gratis que le quedan (0 si ya terminó o el tier no es FREE). */
export function trialDaysLeft(entitlement: TrialInfo): number {
  if (entitlement.tier !== 'FREE') return 0;
  return Math.max(0, Math.ceil((trialEndMs(entitlement) - Date.now()) / DAY_MS));
}

export function limitsFor(entitlement: TrialInfo): TierLimits {
  if (entitlement.gymAccess) return GYM_LIMITS;
  if (isInTrial(entitlement)) return TRIAL_LIMITS;
  return TIER_LIMITS[entitlement.tier];
}

/**
 * Tope de informes de físico por mes: los de la revisión semanal (uno por revisión) más los
 * `physiquePerMonth` extra que se piden desde el perfil del coach.
 */
export function physiqueMonthlyCap(limits: TierLimits): number {
  const fromCheckins = limits.checkinEveryWeeks > 0 ? Math.ceil(5 / limits.checkinEveryWeeks) : 0;
  return fromCheckins + limits.physiquePerMonth;
}

/** ¿El tier del usuario habilita esta feature? (no chequea límites de uso). */
export function can(entitlement: TrialInfo, feature: Feature): boolean {
  return limitsFor(entitlement).features[feature];
}

/**
 * Cuentas con acceso completo (plan COACH) sin depender de la base de datos: la cuenta de
 * demostración que usa el revisor de la tienda tiene que ver todas las funciones aunque su
 * prueba gratis haya vencido. Se pueden sumar más mails con FULL_ACCESS_EMAILS (separados
 * por coma). Son cuentas propias ya creadas; no hace falta que existan en la base.
 */
const DEFAULT_FULL_ACCESS = ['demo@fitai.app', 'vfernandezmussi@gmail.com'];

export function hasFullAccess(email: string | null | undefined): boolean {
  if (!email) return false;
  const extra = (process.env.FULL_ACCESS_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return [...DEFAULT_FULL_ACCESS, ...extra].includes(email.trim().toLowerCase());
}

/** Devuelve el entitlement con plan COACH si el mail es de una cuenta con acceso completo. */
export function withFullAccess<T extends { tier: EntitlementTier }>(
  email: string | null | undefined,
  entitlement: T,
): T {
  return hasFullAccess(email) ? { ...entitlement, tier: 'COACH' as EntitlementTier } : entitlement;
}

/**
 * Un socio de un gimnasio activo usa Forza AI sin pagar (lo paga el gimnasio) con los límites de GYM_LIMITS:
 * un plan de entrenamiento y uno de dieta por mes y algunos mensajes con la IA. Sin anuncios (se lo muestra
 * como PRO). Si ya paga un plan propio (BASIC, GYM, PRO o COACH) no se toca: se queda con lo que contrató.
 */
export function withGymAccess<T extends { tier: EntitlementTier }>(entitlement: T): T & { gymAccess?: boolean } {
  // Si ya paga un plan propio (BASIC, GYM, PRO o COACH) no se toca.
  if (entitlement.tier !== 'FREE') return entitlement;
  return { ...entitlement, tier: 'PRO' as EntitlementTier, gymAccess: true };
}
