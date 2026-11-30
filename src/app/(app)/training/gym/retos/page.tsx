import type { Metadata } from 'next';
import { requireUser } from '@/server/context';
import { listChallengesForMember } from '@/server/gym-challenges';
import { GymChallengesView } from '@/features/gym/challenges-view';

export const metadata: Metadata = { title: 'Retos del gimnasio' };
export const dynamic = 'force-dynamic';

/** Los retos del gimnasio del socio: sumarse y ver el ranking. */
export default async function GymChallengesPage() {
  const ctx = await requireUser();
  const challenges = ctx.gym ? await listChallengesForMember(ctx.userId, ctx.gym.gymId) : [];

  return <GymChallengesView gymName={ctx.gym?.name ?? null} userId={ctx.userId} challenges={challenges} />;
}
