'use server';

import { z } from 'zod';
import { requireUser } from '@/server/context';
import { prisma } from '@/server/db';
import { can, limitsFor } from '@/server/entitlements';
import { aiConfigured } from '@/server/ai/config';
import { framePayloadSchema, unpackFrames, type FramePayload } from '@/lib/video/frames-payload';
import { techniqueNoteText } from './note';
import { TECHNIQUE_NOTE_MAX, isUsableTechnique, type SavedTechnique, type TechniqueReport, type TechniqueStatus } from './schema';
import { getSavedTechnique, saveTechnique, techniqueUsedThisMonth, writeTechniqueNotes } from './store';

export interface TechniqueResult {
  ok?: boolean;
  error?: string;
  data?: {
    report: TechniqueReport;
    /** Cuándo se hizo (ISO) si ya estaba corregido o se guardó recién; null si el video no sirvió. */
    at: string | null;
    /** Ya estaba corregido: se devuelve lo guardado y no se vuelve a pedir nada a la IA. */
    already: boolean;
  };
}

const idSchema = z.string().uuid();

const inputSchema = z.object({
  exerciseId: idSchema,
  frames: framePayloadSchema,
  note: z.string().trim().max(TECHNIQUE_NOTE_MAX).optional(),
});

/** ¿Puede usarlo (plan COACH) y ya está corregido este ejercicio? */
export async function techniqueStatusAction(raw: { exerciseId: string }): Promise<{ ok?: boolean; error?: string; data?: TechniqueStatus }> {
  const id = idSchema.safeParse(raw?.exerciseId);
  if (!id.success) return { error: 'INVALID' };
  const { userId, entitlement } = await requireUser();
  if (!can(entitlement, 'technique_analysis')) return { ok: true, data: { allowed: false, saved: null } };
  return { ok: true, data: { allowed: true, saved: await getSavedTechnique(userId, id.data) } };
}

/**
 * La IA corrige la técnica de un ejercicio a partir de unos cuadros sacados de un video (el video no se sube ni se
 * guarda, ni tampoco estas imágenes: sólo viajan a la IA para este análisis). Sólo plan COACH y una vez por ejercicio:
 * la corrección queda guardada y escrita en las notas de ese ejercicio en las rutinas, para las semanas siguientes.
 */
export async function analyzeTechniqueAction(raw: {
  exerciseId: string;
  frames: FramePayload;
  note?: string;
}): Promise<TechniqueResult> {
  const parsed = inputSchema.safeParse(raw);
  if (!parsed.success) return { error: 'INVALID' };

  const { userId, profile, entitlement } = await requireUser();
  if (!can(entitlement, 'technique_analysis')) return { error: 'FORBIDDEN' };

  const exerciseId = parsed.data.exerciseId;
  const before = await getSavedTechnique(userId, exerciseId);
  if (before) return { ok: true, data: { report: before.report, at: before.at, already: true } };

  if (!aiConfigured()) return { error: 'NOT_CONFIGURED' };
  // Tope de seguridad por mes (los ejercicios propios y las cuentas nuevas se saltean el "una vez por ejercicio").
  if ((await techniqueUsedThisMonth(userId, profile.timezone)) >= limitsFor(entitlement).techniquePerMonth) {
    return { error: 'LIMIT_MONTH' };
  }
  const ex = await prisma.exercise.findUnique({
    where: { id: exerciseId },
    select: { name: true, equipment: true, cues: true, isCustom: true, createdById: true },
  });
  if (!ex || (ex.isCustom && ex.createdById !== userId)) return { error: 'NOT_FOUND' };

  const { analyzeTechnique } = await import('@/server/ai/gateway');
  const res = await analyzeTechnique({
    profile,
    entitlement,
    exercise: {
      name: ex.name,
      equipment: ex.equipment,
      cues: Array.isArray(ex.cues) ? ex.cues.filter((c): c is string => typeof c === 'string') : [],
    },
    frames: unpackFrames(parsed.data.frames),
    note: parsed.data.note,
  });
  if ('failure' in res) {
    return {
      error:
        res.failure === 'blocked'
          ? 'BLOCKED'
          : res.failure === 'busy'
            ? 'BUSY'
            : res.failure === 'timeout'
              ? 'TIMEOUT'
              : 'INVALID_OUTPUT',
    };
  }

  // Un video que no sirvió (se ve mal, o es otro ejercicio) no gasta el único intento de este ejercicio.
  if (!isUsableTechnique(res)) return { ok: true, data: { report: res, at: null, already: false } };

  const saved: SavedTechnique = { at: new Date().toISOString(), report: res };
  await saveTechnique(userId, exerciseId, saved);
  await writeTechniqueNotes(userId, exerciseId, techniqueNoteText(res, profile.locale)).catch((e) =>
    console.error('[technique] no se pudo escribir en la rutina', e instanceof Error ? e.message : e),
  );
  return { ok: true, data: { report: res, at: saved.at, already: false } };
}
