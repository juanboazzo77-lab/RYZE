import type { Metadata } from 'next';
import { requireUser } from '@/server/context';
import { listClassesForMember, type ClassOccurrenceView } from '@/server/gym-classes';
import { getMemberPlanStatus } from '@/server/gym-plans';
import { GymClassesView } from '@/features/gym/classes-view';

export const metadata: Metadata = { title: 'Clases del gimnasio' };
export const dynamic = 'force-dynamic';

/** Las clases de los próximos 7 días del gimnasio del socio: reservar o cancelar. */
export default async function GymClassesPage() {
  const ctx = await requireUser();
  const now = new Date();
  const [items, planStatus] = ctx.gym
    ? await Promise.all([listClassesForMember(ctx.userId, ctx.gym.gymId, now), getMemberPlanStatus(ctx.userId, ctx.gym.gymId, now)])
    : [[] as ClassOccurrenceView[], { plan: null, awaitingPlan: false, usedThisWeek: 0, trialEnded: false }];

  return (
    <GymClassesView gymName={ctx.gym?.name ?? null} inviteCode={ctx.gym?.inviteCode ?? null} items={items} planStatus={planStatus} />
  );
}
