/**
 * Estimación de objetivos nutricionales: gasto en reposo (Harris-Benedict revisada) + el día a día fuera
 * del entrenamiento + los pasos recomendados + los días de gimnasio + el deporte, y el ajuste por objetivo.
 * Son ESTIMACIONES: la app las ajusta después según evolución y adherencia (check-in semanal).
 *
 * Función pura y testeada. No toca la DB.
 */
import type { ActivityLevel, PrimaryGoal, Sex } from '@prisma/client';

export interface TargetInput {
  sex: Sex;
  ageYears: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goal: PrimaryGoal;
  /** Ritmo de cambio de peso deseado (kg/semana, siempre positivo). Opcional. */
  weeklyRateKg?: number | null;
  /** Segundo objetivo (fuerza o rendimiento): con bajar grasa, el déficit se frena para poder rendir. */
  secondaryGoal?: PrimaryGoal | null;
  /** Días de entrenamiento por semana (los de la rutina). */
  trainingDaysPerWeek?: number | null;
  /** Duración de cada entrenamiento, en minutos (si falta, 60). */
  sessionMinutes?: number | null;
  /** Sesiones de deporte por semana, además del gimnasio. */
  sportSessionsPerWeek?: number | null;
}

export interface TargetResult {
  bmr: number;
  tdee: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  /** Ajuste aplicado sobre el TDEE, en % (negativo = déficit). */
  adjustmentPct: number;
  /** Pasos por día que se recomiendan, ya contados en el gasto. */
  stepsPerDay: number;
  estimated: true;
}

/** El día a día SIN contar el entrenamiento ni las caminatas (trabajo, casa, traslados). */
const DAILY_LIFE_FACTOR: Record<ActivityLevel, number> = {
  SEDENTARY: 1.2,
  LIGHT: 1.25,
  MODERATE: 1.32,
  ACTIVE: 1.42,
  VERY_ACTIVE: 1.55,
};

/** Pasos que ya están dentro del día a día: sólo suman los que pasan de acá. */
const BASE_STEPS = 3000;
/** kcal por paso y por kg de peso (10.000 pasos con 80 kg ≈ 400 kcal). */
const KCAL_PER_STEP_KG = 0.0005;
/** kcal por kg y por hora POR ENCIMA del reposo. */
const GYM_NET_MET = 4;
const SPORT_NET_MET = 6;
const SPORT_SESSION_HOURS = 1.25;
const MAX_TDEE_OVER_BMR = 2.4;

/** Cuánto conviene caminar por día según el objetivo. Con mucho deporte, un poco menos. */
export function recommendedSteps(goal: PrimaryGoal, sportSessionsPerWeek = 0): number {
  const byGoal: Record<PrimaryGoal, number> = {
    LOSE_FAT: 10000,
    RECOMP: 9000,
    MAINTAIN: 8000,
    STRENGTH: 7000,
    PERFORMANCE: 8000,
    GAIN_MUSCLE: 7000,
    UNDECIDED: 8000,
  };
  return byGoal[goal] - (sportSessionsPerWeek >= 4 ? 1000 : 0);
}

/** kcal por kg de peso corporal (aprox. termodinámica de grasa). */
const KCAL_PER_KG = 7700;

function round(n: number, step: number): number {
  return Math.round(n / step) * step;
}
function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** BMR Harris-Benedict (revisada, Roza & Shizgal 1984). `OTHER` promedia las fórmulas masculina y femenina. */
export function harrisBenedict(input: Pick<TargetInput, 'sex' | 'ageYears' | 'heightCm' | 'weightKg'>): number {
  const male = 88.362 + 13.397 * input.weightKg + 4.799 * input.heightCm - 5.677 * input.ageYears;
  const female = 447.593 + 9.247 * input.weightKg + 3.098 * input.heightCm - 4.33 * input.ageYears;
  if (input.sex === 'MALE') return male;
  if (input.sex === 'FEMALE') return female;
  return (male + female) / 2;
}

/** % de ajuste sobre el TDEE según objetivo (y ritmo si se indica). */
export function goalAdjustmentPct(
  goal: PrimaryGoal,
  tdee: number,
  weeklyRateKg?: number | null,
): number {
  if (goal === 'MAINTAIN') return 0;

  if (weeklyRateKg && weeklyRateKg > 0) {
    const dailyKcal = (weeklyRateKg * KCAL_PER_KG) / 7;
    const pct = (dailyKcal / tdee) * 100;
    if (goal === 'LOSE_FAT') return -clamp(pct, 8, 25);
    if (goal === 'GAIN_MUSCLE') return clamp(pct, 5, 15);
  }

  switch (goal) {
    case 'LOSE_FAT':
      return -18;
    case 'GAIN_MUSCLE':
      return 10;
    case 'RECOMP':
      return -5;
    case 'STRENGTH':
      return 5;
    case 'PERFORMANCE':
      return 3;
    default:
      return 0;
  }
}

export function computeTargets(input: TargetInput): TargetResult {
  const bmr = Math.round(harrisBenedict(input));
  const sportSessions = clamp(input.sportSessionsPerWeek ?? 0, 0, 14);
  const stepsPerDay = recommendedSteps(input.goal, sportSessions);

  const dailyLife = bmr * DAILY_LIFE_FACTOR[input.activityLevel];
  const walking = (stepsPerDay - BASE_STEPS) * input.weightKg * KCAL_PER_STEP_KG;
  const gymHours = (clamp(input.trainingDaysPerWeek ?? 0, 0, 7) * clamp(input.sessionMinutes ?? 60, 15, 180)) / 60;
  const gym = (gymHours * GYM_NET_MET * input.weightKg) / 7;
  const sport = (sportSessions * SPORT_SESSION_HOURS * SPORT_NET_MET * input.weightKg) / 7;
  const tdee = Math.round(Math.min(dailyLife + walking + gym + sport, bmr * MAX_TDEE_OVER_BMR));

  let adjustmentPct = goalAdjustmentPct(input.goal, tdee, input.weeklyRateKg);
  if (input.goal === 'LOSE_FAT' && input.secondaryGoal) adjustmentPct = Math.max(adjustmentPct, -18);
  const kcal = round(tdee * (1 + adjustmentPct / 100), 10);

  // Proteína: 2.0 g/kg (2.2 si hay déficit), tope razonable.
  const proteinPerKg = input.goal === 'LOSE_FAT' ? 2.2 : 2.0;
  const proteinG = round(clamp(input.weightKg * proteinPerKg, 60, 260), 5);

  // Grasa: 0.9 g/kg, piso 0.6.
  const fatG = round(clamp(input.weightKg * 0.9, input.weightKg * 0.6, kcal * 0.4 / 9), 5);

  // Carbohidratos: lo que sobra.
  const carbsKcal = Math.max(0, kcal - proteinG * 4 - fatG * 9);
  const carbsG = round(carbsKcal / 4, 5);

  return {
    bmr,
    tdee,
    kcal,
    proteinG,
    carbsG,
    fatG,
    adjustmentPct: Math.round(adjustmentPct * 10) / 10,
    stepsPerDay,
    estimated: true,
  };
}

const GOAL_LABEL: Record<PrimaryGoal, string> = {
  LOSE_FAT: 'bajar grasa',
  GAIN_MUSCLE: 'ganar músculo',
  RECOMP: 'recomposición corporal',
  MAINTAIN: 'mantener tu peso',
  STRENGTH: 'ganar fuerza',
  PERFORMANCE: 'mejorar tu rendimiento',
  UNDECIDED: 'mantener tu peso mientras definís un objetivo',
};

/** Explicación breve y personalizada de por qué estos números, para mostrar al usuario. */
export function nutritionTargetRationale(
  goal: PrimaryGoal,
  adjustmentPct: number,
  weeklyRateKg: number | null | undefined,
  proteinG: number,
): string {
  const goalLabel = GOAL_LABEL[goal];
  const rate = weeklyRateKg ? ` a un ritmo de ~${weeklyRateKg} kg/semana` : '';
  if (adjustmentPct === 0) {
    return `Calorías en tu gasto estimado para ${goalLabel}, con ${proteinG} g de proteína para conservar masa muscular.`;
  }
  const direction = adjustmentPct < 0 ? 'por debajo de' : 'por encima de';
  return (
    `Calorías ${Math.abs(Math.round(adjustmentPct))}% ${direction} tu gasto estimado, pensadas para ${goalLabel}${rate}, ` +
    `con ${proteinG} g de proteína para sostener tu masa muscular en el proceso.`
  );
}

/** Ritmo semanal sugerido por defecto (kg/semana) según objetivo. */
export function defaultWeeklyRateKg(goal: PrimaryGoal): number | null {
  switch (goal) {
    case 'LOSE_FAT':
      return 0.5;
    case 'GAIN_MUSCLE':
      return 0.25;
    case 'RECOMP':
      return 0.1;
    default:
      return null;
  }
}

export function ageFromBirthdate(birthdate: Date, now = new Date()): number {
  let age = now.getFullYear() - birthdate.getFullYear();
  const m = now.getMonth() - birthdate.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birthdate.getDate())) age--;
  return age;
}
