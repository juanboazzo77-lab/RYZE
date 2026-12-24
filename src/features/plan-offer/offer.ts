/**
 * Cuándo se le ofrece un plan pago a quien todavía no paga: en la prueba gratis o con la prueba ya vencida. Nunca a
 * socios de un gimnasio (lo paga el gimnasio), a quien ya paga ni el primer día.
 */
export interface PlanOffer {
  inTrial: boolean;
  daysLeft: number;
}

/** Cada cuántas horas, como mucho, vuelve a aparecer el cartel. */
export const OFFER_EVERY_HOURS = 24;
/** Tiempo de uso en el inicio antes de mostrarlo: que no sea lo primero que ve al abrir. */
export const OFFER_DELAY_MS = 15_000;
/** Días después de la última vez que se abrió la app en los que llega la notificación (sólo si la persona la activó). */
export const OFFER_NOTIFICATION_DAYS = [2, 5, 10] as const;
export const OFFER_NOTIFICATION_IDS = [4000, 4001, 4002];
/** Lo que se guarda en el teléfono. Se borra al cerrar sesión. */
export const OFFER_NOTIFY_KEY = 'forza:offer-notify';
export const OFFER_NEXT_PREFIX = 'forza:offer-next:';

export function planOfferFor(who: {
  tier: string;
  inTrial: boolean;
  daysLeft: number;
  hasGym: boolean;
  ageDays: number;
}): PlanOffer | null {
  if (who.hasGym || who.tier !== 'FREE' || who.ageDays < 1) return null;
  return { inTrial: who.inTrial, daysLeft: who.inTrial ? who.daysLeft : 0 };
}

/** El día que termina su primera rutina: sí el primer día, pero nunca a quien ya tenía una, paga o es de un gimnasio. */
export function firstPlanOfferFor(who: { tier: string; inTrial: boolean; daysLeft: number; hasGym: boolean; hadPlan: boolean }): PlanOffer | null {
  if (who.hasGym || who.tier !== 'FREE' || who.hadPlan) return null;
  return { inTrial: who.inTrial, daysLeft: who.inTrial ? who.daysLeft : 0 };
}

/** `saved` es el momento (ms) a partir del cual se puede volver a mostrar. */
export function offerDue(saved: string | null, now: number): boolean {
  const next = Number(saved ?? 0);
  return !Number.isFinite(next) || now >= next;
}

/** Al mediodía de cada uno de los días elegidos, contando desde hoy. */
export function offerNotificationDates(now: Date): Date[] {
  return OFFER_NOTIFICATION_DAYS.map((d) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, 12, 30));
}
