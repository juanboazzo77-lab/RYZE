import { describe, expect, it } from 'vitest';
import { canCombineGoals, goalPair, selectedGoals, toggleGoal } from './goals';

describe('objetivos que se pueden combinar', () => {
  it('dos de cuerpo se contradicen', () => {
    expect(canCombineGoals('LOSE_FAT', 'GAIN_MUSCLE')).toBe(false);
    expect(canCombineGoals('MAINTAIN', 'LOSE_FAT')).toBe(false);
    expect(canCombineGoals('RECOMP', 'GAIN_MUSCLE')).toBe(false);
  });
  it('fuerza y rendimiento se suman', () => {
    expect(canCombineGoals('LOSE_FAT', 'STRENGTH')).toBe(true);
    expect(canCombineGoals('GAIN_MUSCLE', 'PERFORMANCE')).toBe(true);
    expect(canCombineGoals('STRENGTH', 'PERFORMANCE')).toBe(true);
  });
  it('"no sé" va solo', () => {
    expect(canCombineGoals('UNDECIDED', 'STRENGTH')).toBe(false);
  });
});

describe('toggleGoal', () => {
  it('suma un segundo objetivo compatible', () => {
    expect(toggleGoal(['LOSE_FAT'], 'STRENGTH')).toEqual(['LOSE_FAT', 'STRENGTH']);
  });
  it('uno que choca reemplaza al que choca y deja el otro', () => {
    expect(toggleGoal(['LOSE_FAT', 'STRENGTH'], 'GAIN_MUSCLE')).toEqual(['STRENGTH', 'GAIN_MUSCLE']);
    expect(toggleGoal(['LOSE_FAT'], 'GAIN_MUSCLE')).toEqual(['GAIN_MUSCLE']);
    expect(toggleGoal(['LOSE_FAT', 'STRENGTH'], 'UNDECIDED')).toEqual(['UNDECIDED']);
  });
  it('nunca queda en cero ni pasa de dos', () => {
    expect(toggleGoal(['LOSE_FAT'], 'LOSE_FAT')).toEqual(['LOSE_FAT']);
    expect(toggleGoal(['LOSE_FAT', 'STRENGTH'], 'STRENGTH')).toEqual(['LOSE_FAT']);
    expect(toggleGoal(['LOSE_FAT', 'STRENGTH'], 'PERFORMANCE')).toEqual(['LOSE_FAT', 'PERFORMANCE']);
  });
});

describe('goalPair', () => {
  it('el de cuerpo queda como principal aunque se haya elegido segundo', () => {
    expect(goalPair(['STRENGTH', 'GAIN_MUSCLE'])).toEqual({ primaryGoal: 'GAIN_MUSCLE', secondaryGoal: 'STRENGTH' });
    expect(goalPair(['STRENGTH', 'PERFORMANCE'])).toEqual({ primaryGoal: 'STRENGTH', secondaryGoal: 'PERFORMANCE' });
    expect(goalPair([])).toBeNull();
  });
  it('selectedGoals ignora un segundo que ya no combina', () => {
    expect(selectedGoals('STRENGTH', 'STRENGTH')).toEqual(['STRENGTH']);
    expect(selectedGoals('LOSE_FAT', 'PERFORMANCE')).toEqual(['LOSE_FAT', 'PERFORMANCE']);
  });
});
