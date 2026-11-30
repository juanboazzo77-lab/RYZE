import type { Metadata } from 'next';
import { requireUser } from '@/server/context';
import { listMemberRoutines } from '@/server/gym-routines';
import { listActiveMessages } from '@/server/gym-messages';
import { GymHubView } from '@/features/gym/hub-view';

export const metadata: Metadata = { title: 'Rutinas del gimnasio' };
export const dynamic = 'force-dynamic';

/** Las rutinas oficiales del gimnasio del socio. */
export default async function GymRoutinesPage() {
  const ctx = await requireUser();
  const [routines, messages] = ctx.gym ? await Promise.all([listMemberRoutines(ctx.gym.gymId), listActiveMessages(ctx.gym.gymId)]) : [[], []];

  return <GymHubView gymName={ctx.gym?.name ?? null} routines={routines} messages={messages} />;
}
