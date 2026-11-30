import 'server-only';
import { forUser } from '@/server/user-db';

/** Una rutina vacía, armada a mano. */
export async function createManualPlan(userId: string, name: string): Promise<string> {
  const plan = await forUser(userId).workoutPlan.create({
    data: { userId, name, source: 'MANUAL' },
    select: { id: true },
  });
  return plan.id;
}

export async function removePlan(userId: string, timezone: string, id: string): Promise<void> {
  const db = forUser(userId);
  const plan = await db.workoutPlan.findFirst({
    where: { id },
    select: { source: true },
  });
  await db.workoutPlan.deleteMany({ where: { id } });
  if (plan?.source === 'AI') {
    // Le devolvemos el lugar en el cupo mensual: si borra una rutina de IA
    // que no le sirvió, puede generar otra en su lugar sin esperar al mes que viene.
    const { refundPlanGeneration } = await import('@/server/ai/usage');
    await refundPlanGeneration(userId, timezone).catch(() => {});
  }
}
