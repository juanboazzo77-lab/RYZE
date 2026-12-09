import { z } from 'zod';

/**
 * Cómo viajan las imágenes sueltas de un video (la técnica de un ejercicio) del celular al servidor. El video en sí NO
 * se sube: en el aparato se sacan unos cuadros chicos y sólo esos viajan a la IA. Van dentro de un objeto y no en una
 * lista, por lo mismo que las fotos (ver `lib/image/photo-payload.ts`).
 */
const SLOTS = ['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9'] as const;
export const MAX_FRAMES = SLOTS.length;
/** Con menos cuadros no se llega a ver el movimiento. */
export const MIN_FRAMES = 4;

export type FramePayload = Partial<Record<(typeof SLOTS)[number], string>>;

/** Cuadro ya reducido y comprimido en el aparato: ~40-120 KB. El tope deja margen. */
const dataUrlFrame = z
  .string()
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/)
  .max(400_000);

export const framePayloadSchema = z
  .object({
    f0: dataUrlFrame.optional(),
    f1: dataUrlFrame.optional(),
    f2: dataUrlFrame.optional(),
    f3: dataUrlFrame.optional(),
    f4: dataUrlFrame.optional(),
    f5: dataUrlFrame.optional(),
    f6: dataUrlFrame.optional(),
    f7: dataUrlFrame.optional(),
    f8: dataUrlFrame.optional(),
    f9: dataUrlFrame.optional(),
  })
  .refine((p) => unpackFrames(p).length >= MIN_FRAMES);

export function packFrames(list: string[]): FramePayload {
  const out: FramePayload = {};
  list.slice(0, MAX_FRAMES).forEach((p, i) => {
    out[SLOTS[i]!] = p;
  });
  return out;
}

/** Objeto recibido → lista de cuadros, en orden. */
export function unpackFrames(payload: FramePayload | null | undefined): string[] {
  if (!payload) return [];
  return SLOTS.map((k) => payload[k]).filter((p): p is string => typeof p === 'string');
}
