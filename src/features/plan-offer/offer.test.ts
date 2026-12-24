import { describe, expect, it } from 'vitest';
import { firstPlanOfferFor, offerDue, offerNotificationDates, planOfferFor } from './offer';

const free = { tier: 'FREE', inTrial: true, daysLeft: 4, hasGym: false, ageDays: 3 };

describe('a quién se le ofrece un plan', () => {
  it('en la prueba: con los días que quedan', () => {
    expect(planOfferFor(free)).toEqual({ inTrial: true, daysLeft: 4 });
  });
  it('con la prueba vencida', () => {
    expect(planOfferFor({ ...free, inTrial: false, daysLeft: 0, ageDays: 20 })).toEqual({ inTrial: false, daysLeft: 0 });
  });
  it('nunca a quien paga, a un socio de gimnasio ni el primer día', () => {
    expect(planOfferFor({ ...free, tier: 'PRO' })).toBeNull();
    expect(planOfferFor({ ...free, tier: 'BASIC' })).toBeNull();
    expect(planOfferFor({ ...free, hasGym: true })).toBeNull();
    expect(planOfferFor({ ...free, ageDays: 0 })).toBeNull();
  });
});

describe('al terminar la primera rutina', () => {
  const nuevo = { tier: 'FREE', inTrial: true, daysLeft: 7, hasGym: false, hadPlan: false };
  it('se ofrece el mismo día del alta', () => {
    expect(firstPlanOfferFor(nuevo)).toEqual({ inTrial: true, daysLeft: 7 });
  });
  it('no a quien ya tenía una rutina, paga o es de un gimnasio', () => {
    expect(firstPlanOfferFor({ ...nuevo, hadPlan: true })).toBeNull();
    expect(firstPlanOfferFor({ ...nuevo, tier: 'COACH' })).toBeNull();
    expect(firstPlanOfferFor({ ...nuevo, hasGym: true })).toBeNull();
  });
});

describe('cada cuánto', () => {
  it('se puede mostrar si nunca se mostró o ya pasó el plazo', () => {
    expect(offerDue(null, 1000)).toBe(true);
    expect(offerDue('999', 1000)).toBe(true);
    expect(offerDue('1001', 1000)).toBe(false);
    expect(offerDue('basura', 1000)).toBe(true);
  });
  it('las notificaciones van a los 2, 5 y 10 días al mediodía', () => {
    const dates = offerNotificationDates(new Date(2026, 11, 30, 23, 0));
    expect(dates.map((d) => [d.getMonth(), d.getDate(), d.getHours()])).toEqual([
      [0, 1, 12],
      [0, 4, 12],
      [0, 9, 12],
    ]);
  });
});
