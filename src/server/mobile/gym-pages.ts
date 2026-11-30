import 'server-only';
import { requireUser } from '@/server/context';
import { getShareActivity } from '@/server/gyms';
import { listChallengesForMember } from '@/server/gym-challenges';
import { listClassesForMember } from '@/server/gym-classes';
import { listActiveMessages } from '@/server/gym-messages';
import { getMemberPlanStatus } from '@/server/gym-plans';
import { listMemberRoutines } from '@/server/gym-routines';
import { trialDaysLeft, trialState } from '@/features/gym/trial';

/**
 * Lo que arman las páginas de gimnasio de la web. El gimnasio sale siempre de la sesión: la app no puede pedir el de
 * otra persona. El código del gimnasio no viaja: en la app no se usa (ahí no se invita a pagar por fuera).
 */

export async function gymHubScreen() {
  const { gym } = await requireUser();
  if (!gym) return { gymName: null, routines: [], messages: [] };
  const [routines, messages] = await Promise.all([listMemberRoutines(gym.gymId), listActiveMessages(gym.gymId)]);
  return { gymName: gym.name, routines, messages };
}

export async function gymClassesScreen() {
  const { userId, gym } = await requireUser();
  if (!gym) return { gymName: null, items: [], planStatus: { plan: null, awaitingPlan: false, usedThisWeek: 0, trialEnded: false } };
  const now = new Date();
  const [items, planStatus] = await Promise.all([listClassesForMember(userId, gym.gymId, now), getMemberPlanStatus(userId, gym.gymId, now)]);
  return { gymName: gym.name, items, planStatus };
}

export async function gymChallengesScreen() {
  const { userId, gym } = await requireUser();
  return { gymName: gym?.name ?? null, userId, challenges: gym ? await listChallengesForMember(userId, gym.gymId) : [] };
}

export async function gymSettingsScreen() {
  const ctx = await requireUser();
  const shareActivity = ctx.gym ? await getShareActivity(ctx.userId) : false;
  const state = ctx.gym ? trialState(ctx.gym) : 'NONE';
  // Si ya paga un plan, no se le muestra el aviso de prueba.
  const paying = ctx.entitlement.tier !== 'FREE' && !ctx.entitlement.gymAccess;
  const trial = ctx.gym && state !== 'NONE' && !paying ? { state, daysLeft: trialDaysLeft(ctx.gym.trialEndsAt) } : null;
  return { gymName: ctx.gym?.name ?? null, shareActivity, trial };
}
