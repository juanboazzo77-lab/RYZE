import { describe, expect, it } from 'vitest';
import {
  ageFromBirthdate,
  computeTargets,
  defaultWeeklyRateKg,
  goalAdjustmentPct,
  harrisBenedict,
} from './targets';

describe('harrisBenedict', () => {
  it('hombre 80kg / 180cm / 30a ≈ 1853.6', () => {
    expect(harrisBenedict({ sex: 'MALE', weightKg: 80, heightCm: 180, ageYears: 30 })).toBeCloseTo(1853.63, 1);
  });
  it('mujer 60kg / 165cm / 30a ≈ 1383.7', () => {
    expect(harrisBenedict({ sex: 'FEMALE', weightKg: 60, heightCm: 165, ageYears: 30 })).toBeCloseTo(1383.68, 1);
  });
  it('OTHER queda entre las dos fórmulas', () => {
    const m = harrisBenedict({ sex: 'MALE', weightKg: 70, heightCm: 170, ageYears: 30 });
    const f = harrisBenedict({ sex: 'FEMALE', weightKg: 70, heightCm: 170, ageYears: 30 });
    const o = harrisBenedict({ sex: 'OTHER', weightKg: 70, heightCm: 170, ageYears: 30 });
    expect(o).toBeGreaterThan(f);
    expect(o).toBeLessThan(m);
  });
});

describe('goalAdjustmentPct', () => {
  it('MAINTAIN = 0', () => {
    expect(goalAdjustmentPct('MAINTAIN', 2500)).toBe(0);
  });
  it('LOSE_FAT sin ritmo = -18%', () => {
    expect(goalAdjustmentPct('LOSE_FAT', 2500)).toBe(-18);
  });
  it('LOSE_FAT con ritmo se clampa a [-25, -8]', () => {
    expect(goalAdjustmentPct('LOSE_FAT', 2500, 2)).toBe(-25); // ritmo enorme → tope
    expect(goalAdjustmentPct('LOSE_FAT', 2500, 0.05)).toBe(-8); // ritmo mínimo → piso
  });
  it('GAIN_MUSCLE positivo', () => {
    expect(goalAdjustmentPct('GAIN_MUSCLE', 2500)).toBe(10);
  });
});

describe('computeTargets', () => {
  const base = {
    sex: 'MALE' as const,
    ageYears: 30,
    heightCm: 180,
    weightKg: 80,
    activityLevel: 'MODERATE' as const,
  };

  it('mantener: kcal ≈ TDEE y macros cierran', () => {
    const r = computeTargets({ ...base, goal: 'MAINTAIN' });
    expect(r.bmr).toBe(1854);
    // Día a día (1854 × 1,32) + 8.000 pasos (5.000 de más × 80 kg × 0,0005).
    expect(r.tdee).toBe(Math.round(1854 * 1.32 + 200));
    expect(r.stepsPerDay).toBe(8000);
    expect(r.kcal).toBe(Math.round((r.tdee / 10)) * 10);
    // kcal reconstruido desde macros dentro de ±30 (redondeo a 5g)
    const fromMacros = r.proteinG * 4 + r.carbsG * 4 + r.fatG * 9;
    expect(Math.abs(fromMacros - r.kcal)).toBeLessThanOrEqual(30);
  });

  it('perder grasa: déficit y más proteína', () => {
    const cut = computeTargets({ ...base, goal: 'LOSE_FAT' });
    const maintain = computeTargets({ ...base, goal: 'MAINTAIN' });
    expect(cut.kcal).toBeLessThan(maintain.kcal);
    expect(cut.adjustmentPct).toBeLessThan(0);
    expect(cut.proteinG).toBeGreaterThanOrEqual(maintain.proteinG);
  });

  it('ganar músculo: superávit', () => {
    const bulk = computeTargets({ ...base, goal: 'GAIN_MUSCLE' });
    const maintain = computeTargets({ ...base, goal: 'MAINTAIN' });
    expect(bulk.kcal).toBeGreaterThan(maintain.kcal);
  });

  it('cada día de entrenamiento sube el gasto, según el peso y los minutos', () => {
    const none = computeTargets({ ...base, goal: 'MAINTAIN' });
    const four = computeTargets({ ...base, goal: 'MAINTAIN', trainingDaysPerWeek: 4 });
    const longer = computeTargets({ ...base, goal: 'MAINTAIN', trainingDaysPerWeek: 4, sessionMinutes: 90 });
    // 4 h por semana × 4 MET × 80 kg / 7 días
    expect(four.tdee - none.tdee).toBeCloseTo(183, -1);
    expect(longer.tdee).toBeGreaterThan(four.tdee);
  });

  it('el deporte suma aparte y el gasto tiene un tope', () => {
    const none = computeTargets({ ...base, goal: 'MAINTAIN' });
    const some = computeTargets({ ...base, goal: 'MAINTAIN', sportSessionsPerWeek: 3 });
    const capped = computeTargets({ ...base, goal: 'MAINTAIN', sportSessionsPerWeek: 14, trainingDaysPerWeek: 7, sessionMinutes: 180 });
    expect(some.tdee).toBeGreaterThan(none.tdee);
    expect(capped.tdee).toBe(Math.round(capped.bmr * 2.4));
  });

  it('se recomienda caminar más para bajar grasa y un poco menos con mucho deporte', () => {
    expect(computeTargets({ ...base, goal: 'LOSE_FAT' }).stepsPerDay).toBe(10000);
    expect(computeTargets({ ...base, goal: 'GAIN_MUSCLE' }).stepsPerDay).toBe(7000);
    expect(computeTargets({ ...base, goal: 'LOSE_FAT', sportSessionsPerWeek: 5 }).stepsPerDay).toBe(9000);
  });

  it('bajar grasa con fuerza o rendimiento frena el déficit', () => {
    const alone = computeTargets({ ...base, goal: 'LOSE_FAT', weeklyRateKg: 1 });
    const both = computeTargets({ ...base, goal: 'LOSE_FAT', weeklyRateKg: 1, secondaryGoal: 'PERFORMANCE' });
    expect(alone.adjustmentPct).toBe(-25);
    expect(both.adjustmentPct).toBe(-18);
  });

  it('todos los macros son no negativos y múltiplos de 5', () => {
    const r = computeTargets({ ...base, goal: 'LOSE_FAT', weeklyRateKg: 0.5 });
    for (const v of [r.proteinG, r.carbsG, r.fatG]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v % 5).toBe(0);
    }
  });
});

describe('helpers', () => {
  it('defaultWeeklyRateKg', () => {
    expect(defaultWeeklyRateKg('LOSE_FAT')).toBe(0.5);
    expect(defaultWeeklyRateKg('MAINTAIN')).toBeNull();
  });
  it('ageFromBirthdate', () => {
    expect(ageFromBirthdate(new Date('1994-06-15'), new Date('2026-09-03'))).toBe(32);
    expect(ageFromBirthdate(new Date('1994-12-15'), new Date('2026-09-03'))).toBe(31);
  });
});
