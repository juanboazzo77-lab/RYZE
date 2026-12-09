import { describe, expect, it } from 'vitest';
import { frameTimes } from './extract-frames';

describe('cuadros de un video', () => {
  it('se reparten a lo largo del video sin tomar el primer ni el último instante', () => {
    const t = frameTimes(10, 8);
    expect(t).toHaveLength(8);
    expect(t[0]).toBeGreaterThan(0);
    expect(t.at(-1)).toBeLessThan(10);
    expect([...t].sort((a, b) => a - b)).toEqual(t);
  });

  it('con un solo cuadro toma el medio', () => {
    expect(frameTimes(10, 1)).toEqual([5]);
  });
});
