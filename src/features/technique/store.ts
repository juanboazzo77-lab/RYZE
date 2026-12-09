import 'server-only';
import { DateTime } from 'luxon';
import { prisma } from '@/server/db';
import { appendNote } from './note';
import { savedTechniqueSchema, type SavedTechnique } from './schema';

/**
 * Dónde queda la corrección de cada ejercicio: dentro del perfil del coach (`training.techniqueChecks`, un solo
 * informe por ejercicio), sin tabla nueva. Y un resumen corto escrito en las notas de ese ejercicio en las rutinas.
 */

/** Cuántas correcciones válidas lleva este mes (un video que no sirvió no cuenta). */
export async function techniqueUsedThisMonth(userId: string, timezone: string): Promise<number> {
  const monthStart = DateTime.now().setZone(timezone).startOf('month').toISODate()!;
  const rows = await prisma.aiUsageDaily.findMany({
    where: { userId, task: 'technique', day: { gte: new Date(`${monthStart}T00:00:00.000Z`) } },
    select: { messageCount: true },
  });
  return rows.reduce((n, r) => n + r.messageCount, 0);
}

export async function getSavedTechnique(userId: string, exerciseId: string): Promise<SavedTechnique | null> {
  const row = await prisma.coachProfile.findUnique({ where: { userId }, select: { training: true } });
  const checks = (row?.training as { techniqueChecks?: Record<string, unknown> } | null)?.techniqueChecks;
  const parsed = savedTechniqueSchema.safeParse(checks?.[exerciseId]);
  return parsed.success ? parsed.data : null;
}

/** Guarda la corrección de ese ejercicio sin pisar el resto del perfil ni las de otros ejercicios. */
export async function saveTechnique(userId: string, exerciseId: string, saved: SavedTechnique): Promise<void> {
  const value = JSON.stringify(saved);
  await prisma.$executeRaw`
    INSERT INTO "coach_profile" ("id", "user_id", "health", "food", "training", "goal", "lifestyle", "updated_at")
    VALUES (
      gen_random_uuid(), ${userId}::uuid, '{}'::jsonb, '{}'::jsonb,
      jsonb_build_object('techniqueChecks', jsonb_build_object(${exerciseId}::text, ${value}::jsonb)),
      '{}'::jsonb, '{}'::jsonb, now()
    )
    ON CONFLICT ("user_id") DO UPDATE SET
      "training" = jsonb_set(
        COALESCE("coach_profile"."training", '{}'::jsonb),
        '{techniqueChecks}',
        COALESCE("coach_profile"."training" -> 'techniqueChecks', '{}'::jsonb)
          || jsonb_build_object(${exerciseId}::text, ${value}::jsonb),
        true
      ),
      "updated_at" = now()
  `;
}

/** Escribe el resumen en ese ejercicio de todas las rutinas de la persona (queda para las semanas siguientes). */
export async function writeTechniqueNotes(userId: string, exerciseId: string, text: string): Promise<number> {
  const rows = await prisma.planExercise.findMany({
    where: { exerciseId, planDay: { plan: { userId } } },
    select: { id: true, notes: true },
  });
  for (const r of rows) {
    await prisma.planExercise.update({ where: { id: r.id }, data: { notes: appendNote(r.notes, text) } });
  }
  return rows.length;
}
