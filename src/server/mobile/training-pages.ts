import 'server-only';
import { z } from 'zod';
import { requireUser } from '@/server/context';
import { prisma } from '@/server/db';
import { getExerciseGuide } from '@/features/training/exercise-guide';
import { getCompletedWorkout, getExerciseProgress } from '@/features/training/history-queries';
import { createManualPlan, removePlan } from '@/features/training/plan-core';
import { getPlanEditor, getTrainingOverview } from '@/features/training/queries';
import { createPlanSchema, idSchema } from '@/features/training/schema';

/** Las pantallas de entrenamiento que en la app necesitan internet. Todo lo que llega se revisa como en la web. */

const uuid = z.string().uuid();

/** El id pedido, sólo si tiene forma de id. */
const askedId = (raw: unknown) => {
  const parsed = uuid.safeParse((raw as { id?: unknown } | null)?.id);
  return parsed.success ? parsed.data : null;
};

export async function plansScreen() {
  const { profile } = await requireUser();
  return (await getTrainingOverview(profile)).plans;
}

export async function planEditorScreen(raw: unknown) {
  const { profile } = await requireUser();
  const id = askedId(raw);
  return id ? getPlanEditor(profile, id) : null;
}

export async function workoutScreen(raw: unknown) {
  const { profile } = await requireUser();
  const id = askedId(raw);
  return id ? getCompletedWorkout(profile, id) : null;
}

/** Un ejercicio creado por otra persona no se muestra. */
async function visibleExercise(userId: string, id: string): Promise<boolean> {
  const found = await prisma.exercise.findFirst({
    where: { id, OR: [{ isCustom: false }, { createdById: userId }] },
    select: { id: true },
  });
  return found !== null;
}

export async function exerciseScreen(raw: unknown) {
  const { userId, profile } = await requireUser();
  const id = askedId(raw);
  if (!id || !(await visibleExercise(userId, id))) return null;
  return getExerciseProgress(profile, id, 365);
}

/** Aparte del progreso: la primera vez puede tardar porque se arma con IA. */
export async function exerciseGuideScreen(raw: unknown) {
  const { userId, profile, entitlement } = await requireUser();
  const id = askedId(raw);
  if (!id || !(await visibleExercise(userId, id))) return null;
  return getExerciseGuide(profile, id, entitlement);
}

export async function createMyPlan(raw: unknown): Promise<{ ok?: boolean; error?: string; data?: { id: string } }> {
  const parsed = createPlanSchema.safeParse(raw);
  if (!parsed.success) return { error: 'INVALID' };
  const { userId } = await requireUser();
  return { ok: true, data: { id: await createManualPlan(userId, parsed.data.name) } };
}

export async function deleteMyPlan(raw: unknown): Promise<{ ok?: boolean; error?: string }> {
  const parsed = idSchema.safeParse(raw);
  if (!parsed.success) return { error: 'INVALID' };
  const { userId, profile } = await requireUser();
  await removePlan(userId, profile.timezone, parsed.data.id);
  return { ok: true };
}
