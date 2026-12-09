import { describe, expect, it } from 'vitest';
import { MAX_FRAMES, MIN_FRAMES, framePayloadSchema, packFrames, unpackFrames } from './frames-payload';

const frame = (_n: number) => 'data:image/jpeg;base64,AAAA';

describe('cuadros de un video', () => {
  it('van y vuelven en orden', () => {
    const list = Array.from({ length: 6 }, (_, i) => `data:image/jpeg;base64,${'Q'.repeat(i + 1)}`);
    expect(unpackFrames(packFrames(list))).toEqual(list);
  });

  it('se descartan los que sobran', () => {
    const list = Array.from({ length: MAX_FRAMES + 3 }, () => frame(1));
    expect(unpackFrames(packFrames(list))).toHaveLength(MAX_FRAMES);
  });

  it('piden un mínimo para poder ver el movimiento', () => {
    expect(framePayloadSchema.safeParse(packFrames(Array(MIN_FRAMES - 1).fill(frame(1)))).success).toBe(false);
    expect(framePayloadSchema.safeParse(packFrames(Array(MIN_FRAMES).fill(frame(1)))).success).toBe(true);
  });

  it('sólo aceptan imágenes JPEG ya reducidas', () => {
    const bad = packFrames([...Array(MIN_FRAMES - 1).fill(frame(1)), 'data:video/mp4;base64,AAAA']);
    expect(framePayloadSchema.safeParse(bad).success).toBe(false);
    const huge = packFrames([...Array(MIN_FRAMES - 1).fill(frame(1)), `data:image/jpeg;base64,${'A'.repeat(500_000)}`]);
    expect(framePayloadSchema.safeParse(huge).success).toBe(false);
  });
});
