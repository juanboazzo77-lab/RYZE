import { describe, expect, it } from 'vitest';
import { FIRST_WEEK, firstWeek, type FirstWeekInput } from './first-week';

const base: FirstWeekInput = { createdDay: '2026-12-20', todayISO: '2026-12-20', hasPlan: false, trained: [], food: [], weigh: ['2026-12-20'] };

describe('firstWeek', () => {
  it('las cuentas anteriores a la función no la ven', () => {
    expect(firstWeek({ ...base, createdDay: '2026-12-14', todayISO: '2026-12-15' })).toBeNull();
  });

  it('el día del alta: sólo el peso del registro, sin pasos hechos', () => {
    const s = firstWeek(base)!;
    expect(s.dayNumber).toBe(1);
    expect(s.visible).toBe(true);
    expect(s.complete).toBe(false);
    expect(s.steps.map((x) => x.key)).toEqual(['plan', 'train', 'food', 'weigh', 'return']);
    expect(s.steps.find((x) => x.key === 'weigh')).toMatchObject({ done: false, count: 1 });
    expect(s.steps.find((x) => x.key === 'return')!.count).toBe(0);
  });

  it('pesarse otro día cuenta, y volver no cuenta el día del alta', () => {
    const s = firstWeek({ ...base, todayISO: '2026-12-22', weigh: ['2026-12-20', '2026-12-22'], food: ['2026-12-20', '2026-12-21'] })!;
    expect(s.steps.find((x) => x.key === 'weigh')!.done).toBe(true);
    expect(s.steps.find((x) => x.key === 'return')).toMatchObject({ done: false, count: 2 });
  });

  it('se completa con todos los pasos y sigue completa aunque pase el tiempo', () => {
    const input: FirstWeekInput = {
      createdDay: '2026-12-20',
      todayISO: '2026-12-24',
      hasPlan: true,
      trained: ['2026-12-21'],
      food: ['2026-12-20', '2026-12-21', '2026-12-23'],
      weigh: ['2026-12-20', '2026-12-24'],
    };
    const s = firstWeek(input)!;
    expect(s.complete).toBe(true);
    expect(s.doneCount).toBe(5);
    const later = firstWeek({ ...input, todayISO: '2027-02-10' })!;
    expect(later.complete).toBe(true);
    expect(later.visible).toBe(false);
  });

  it('lo hecho después de la ventana no cuenta', () => {
    const s = firstWeek({ ...base, todayISO: '2027-01-15', hasPlan: true, trained: ['2027-01-10'], food: [], weigh: [] })!;
    expect(s.steps.find((x) => x.key === 'train')!.done).toBe(false);
    expect(s.visible).toBe(false);
  });

  it('la ventana dura diez días', () => {
    expect(firstWeek({ ...base, todayISO: '2020-12-29'.replace('2020', '2026') })!.visible).toBe(true);
    expect(firstWeek({ ...base, todayISO: '2026-12-30' })!.visible).toBe(false);
    expect(FIRST_WEEK.bonusXp).toBe(150);
  });
});
