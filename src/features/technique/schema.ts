import { z } from 'zod';

/**
 * Lo que la IA devuelve al mirar la técnica de un ejercicio en un video. Tolerante: si el modelo se pasa de largo en un
 * texto se recorta, y lo que no devuelva queda vacío, en vez de perder todo el análisis por eso.
 */

/** Texto con largo máximo: recorta si se pasa y queda '' si falta. */
const str = (max: number) =>
  z
    .string()
    .max(max)
    .catch((ctx) => (typeof ctx.input === 'string' ? ctx.input.trim().slice(0, max) : ''));

/** Lista que descarta los elementos inválidos en vez de tirar abajo toda la lista. */
const lenientList = <T extends z.ZodTypeAny>(item: T, max: number) =>
  z.preprocess(
    (v) => (Array.isArray(v) ? v.filter((x) => item.safeParse(x).success).slice(0, max) : []),
    z.array(item).max(max),
  );

const fixItem = z.object({
  /** Qué está mal, en una frase. */
  problem: str(160),
  /** Por qué importa (rendimiento o riesgo). */
  why: str(260),
  /** Cómo corregirlo, concreto. */
  how: str(260),
});

export const techniqueReportSchema = z.object({
  /** ¿Lo que se ve es de verdad ese ejercicio? */
  matchesExercise: z.boolean().catch(true),
  /** ¿Se ve lo bastante bien para opinar? */
  visibility: z.enum(['CLEAR', 'PARTIAL', 'POOR']).catch('PARTIAL'),
  /** Valoración general: GOOD (buena), MINOR (pequeños ajustes), MAJOR (conviene corregir ya). */
  level: z.enum(['GOOD', 'MINOR', 'MAJOR']).catch('MINOR'),
  /** 2-3 frases con la lectura general, hablándole de vos. */
  summary: str(600),
  /** Hasta 3 cosas que ya hace bien. */
  strengths: lenientList(str(220), 3).transform((xs) => xs.filter((x) => x.length > 0)),
  /** Hasta 4 correcciones, de la más importante a la menos. */
  fixes: lenientList(fixItem, 4).transform((xs) => xs.filter((x) => x.problem.length > 0)),
  /** Aviso si hay algo que puede lastimarlo; vacío si no. */
  safety: str(300),
  /** Lo único en lo que enfocarse en la próxima serie. */
  nextFocus: str(220),
  /** Cómo grabar para que se vea mejor; vacío si ya se veía bien. */
  filmingTips: str(260),
});
export type TechniqueReport = z.infer<typeof techniqueReportSchema>;

export const TECHNIQUE_NOTE_MAX = 300;

/** El informe tiene algo que mostrar (si no, el modelo no devolvió nada útil). */
export function hasTechniqueContent(r: TechniqueReport): boolean {
  return r.summary.length > 0 || r.fixes.length > 0 || r.strengths.length > 0;
}

/** La corrección guardada de un ejercicio (una por ejercicio y por persona). */
export const savedTechniqueSchema = z.object({
  at: z.string(),
  report: techniqueReportSchema,
});
export type SavedTechnique = z.infer<typeof savedTechniqueSchema>;

/** Lo que la pantalla necesita saber de un ejercicio: si el plan la incluye y si ya está corregido. */
export interface TechniqueStatus {
  allowed: boolean;
  saved: SavedTechnique | null;
}

/** La corrección vale (se vio bien y era ese ejercicio): sólo así se guarda y gasta el único intento. */
export function isUsableTechnique(r: TechniqueReport): boolean {
  return r.matchesExercise && r.visibility !== 'POOR' && hasTechniqueContent(r);
}
