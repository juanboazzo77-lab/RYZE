import 'server-only';
import { requireUser } from '@/server/context';
import { aiConfigured } from '@/server/ai/config';
import { usageSnapshot } from '@/server/ai/usage';
import { getNewPlanDraft } from '@/features/coach/queries';
import { listCoachMemories } from '@/features/coach-memory/queries';

/** Lo que arma la página "memoria del coach" de la web. */
export async function memoryScreen() {
  const ctx = await requireUser();
  return listCoachMemories(ctx.userId);
}

/** Lo que arma la página "generar plan con IA" de la web. */
export async function newPlanScreen() {
  const ctx = await requireUser();
  if (!aiConfigured()) return { configured: false as const };
  const [initialDraft, usage] = await Promise.all([
    getNewPlanDraft(ctx.userId),
    usageSnapshot(ctx.userId, ctx.entitlement, ctx.profile.timezone),
  ]);
  return {
    configured: true as const,
    initialDraft,
    usage: { used: usage.plansUsed, limit: usage.plansLimit },
    defaultDays: ctx.profile.daysAvailable,
  };
}
