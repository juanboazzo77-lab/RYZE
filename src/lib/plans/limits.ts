import type { Entitlement, EntitlementTier } from '@prisma/client';

/**
 * Qué incluye cada plan. Es información pública (la muestran la pantalla de planes de la web y la de la app). Quién
 * tiene qué plan y quién puede usar cada cosa lo decide sólo el servidor (`src/server/entitlements.ts`).
 */

export type Feature =
  | 'ai_coach_message'
  | 'ai_generate_plan'
  | 'ai_meal_plan'
  | 'weekly_checkin'
  | 'advanced_stats'
  | 'progression_analysis'
  | 'coach_profile'
  | 'physique_analysis'
  | 'technique_analysis';

export interface TierLimits {
  /** Mensajes/día con el AI Coach. `Infinity` = sin límite. */
  aiCoachMessagesPerDay: number;
  /** Generaciones de plan con IA por mes. */
  aiPlansPerMonth: number;
  /** Análisis de físico por foto por mes (cada uno cuesta ~4 centavos de IA). */
  physiquePerMonth: number;
  /** Correcciones de técnica con video por mes (~0,5 centavos de IA cada una). Sólo hace falta como tope de seguridad: se corrige una vez por ejercicio. */
  techniquePerMonth: number;
  /** Cada cuántas semanas puede hacer la revisión semanal con IA (0 = no incluida). */
  checkinEveryWeeks: number;
  /** Lecturas de comida por foto/texto con IA por día. */
  aiQuickPerDay: number;
  /** Planes de comidas con IA por mes. */
  mealPlansPerMonth: number;
  features: Record<Feature, boolean>;
}

/** Días de prueba gratis para una cuenta FREE nueva, antes de tener que pagar. */
export const TRIAL_DAYS = 3;

/**
 * Plan de un socio de gimnasio: lo paga el gimnasio (por fuera de la tienda). Un plan de entrenamiento y uno de
 * dieta por mes, algunos mensajes con la IA por día y una revisión con ajustes cada dos semanas. Sin los extras caros
 * (análisis de físico, perfil de coaching). Es lo mismo para quien lo recibe de un gimnasio, quien paga el plan
 * por la web y quien compra el plan GYM en las tiendas. Está pensado para que el costo de IA por socio quede muy por debajo
 * de lo que paga el gimnasio.
 */
export const GYM_LIMITS: TierLimits = {
  aiCoachMessagesPerDay: 5,
  aiPlansPerMonth: 1,
  physiquePerMonth: 0,
  techniquePerMonth: 0,
  checkinEveryWeeks: 2,
  aiQuickPerDay: 5,
  mealPlansPerMonth: 1,
  features: {
    ai_coach_message: true,
    ai_generate_plan: true,
    ai_meal_plan: true,
    weekly_checkin: true,
    advanced_stats: false,
    progression_analysis: true,
    coach_profile: false,
    physique_analysis: false,
    technique_analysis: false,
  },
};

export const TIER_LIMITS: Record<EntitlementTier, TierLimits> = {
  // Terminada la prueba gratis (`TRIAL_LIMITS`), FREE queda bloqueada del todo
  // para IA: hay que pasar a BASIC o superior para seguir usándola.
  FREE: {
    aiCoachMessagesPerDay: 0,
    aiPlansPerMonth: 0,
    physiquePerMonth: 0,
    techniquePerMonth: 0,
    checkinEveryWeeks: 0,
    aiQuickPerDay: 0,
    mealPlansPerMonth: 0,
    features: {
      ai_coach_message: false,
      ai_generate_plan: false,
      ai_meal_plan: false,
      weekly_checkin: false,
      advanced_stats: false,
      progression_analysis: false,
      coach_profile: false,
      physique_analysis: false,
      technique_analysis: false,
    },
  },
  BASIC: {
    aiCoachMessagesPerDay: 10,
    aiPlansPerMonth: 1,
    physiquePerMonth: 0,
    techniquePerMonth: 0,
    checkinEveryWeeks: 0,
    aiQuickPerDay: 5,
    mealPlansPerMonth: 0,
    features: {
      ai_coach_message: true,
      ai_generate_plan: true,
      ai_meal_plan: false,
      weekly_checkin: false,
      advanced_stats: false,
      progression_analysis: false,
      coach_profile: false,
      physique_analysis: false,
      technique_analysis: false,
    },
  },
  // Plan GYM de las tiendas: lo mismo que recibe un socio de gimnasio.
  GYM: GYM_LIMITS,
  PRO: {
    aiCoachMessagesPerDay: 30,
    aiPlansPerMonth: 4,
    physiquePerMonth: 0,
    techniquePerMonth: 0,
    checkinEveryWeeks: 2,
    aiQuickPerDay: 12,
    mealPlansPerMonth: 4,
    features: {
      ai_coach_message: true,
      ai_generate_plan: true,
      ai_meal_plan: true,
      weekly_checkin: true,
      advanced_stats: true,
      progression_analysis: true,
      coach_profile: false,
      physique_analysis: false,
      technique_analysis: false,
    },
  },
  COACH: {
    aiCoachMessagesPerDay: 60,
    aiPlansPerMonth: 8,
    physiquePerMonth: 2,
    techniquePerMonth: 60,
    checkinEveryWeeks: 1,
    aiQuickPerDay: 20,
    mealPlansPerMonth: 10,
    features: {
      ai_coach_message: true,
      ai_generate_plan: true,
      ai_meal_plan: true,
      weekly_checkin: true,
      advanced_stats: true,
      progression_analysis: true,
      coach_profile: true,
      physique_analysis: false,
      technique_analysis: true,
    },
  },
};

/*
 * Costos de referencia (estimados). Chat al coach con Claude Haiku 5.5: ~0,1 c por
 * mensaje. Con Claude Sonnet 5.5: plan ~7 c, revisión semanal con fotos ~6 c, ~30 c de
 * reserva (plan de comidas, etc.). Los cupos están calculados para que, usándolos al
 * 100 % todos los días, la IA cueste como máximo ~50 % del ingreso neto del caso MÁS
 * barato de cada plan: duración de 12 meses (30 % de descuento, ver plan-durations.ts)
 * y 30 % de comisión de la tienda. BASIC 2,99 -> ~1,0 USD; PRO 7,00/mes -> ~2,4 USD;
 * COACH 14,00/mes -> ~4,9 USD. Si cambian los precios o los modelos, recalcular.
 */

/**
 * Límites durante la prueba gratis (primeros `TRIAL_DAYS` días de una cuenta
 * FREE): acceso completo, igual que COACH, para que pueda probar todo antes
 * de decidir qué plan pagar.
 */
export const TRIAL_LIMITS: TierLimits = {
  ...TIER_LIMITS.COACH,
  // Todas las features, pero con cupos chicos: la prueba es gratis y cuesta IA real.
  aiCoachMessagesPerDay: 5,
  aiPlansPerMonth: 1,
  physiquePerMonth: 1,
  techniquePerMonth: 3,
  checkinEveryWeeks: 1,
  aiQuickPerDay: 8,
  mealPlansPerMonth: 1,
};

/** Sólo FREE ve publicidad (BASIC/PRO/COACH la sacan, sin importar la prueba). */
export function showAds(entitlement: Pick<Entitlement, 'tier'>): boolean {
  return entitlement.tier === 'FREE';
}
