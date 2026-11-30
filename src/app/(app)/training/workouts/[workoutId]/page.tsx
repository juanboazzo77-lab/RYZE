import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireUser } from '@/server/context';
import { getT } from '@/i18n/server';
import { getCompletedWorkout } from '@/features/training/history-queries';
import { WorkoutDetailView } from '@/features/training/workout-detail-view';

export const metadata: Metadata = { title: 'Entrenamiento' };

export default async function CompletedWorkoutPage({
  params,
}: {
  params: Promise<{ workoutId: string }>;
}) {
  const [{ t, locale }, ctx, { workoutId }] = await Promise.all([
    getT(),
    requireUser(),
    params,
  ]);
  const w = await getCompletedWorkout(ctx.profile, workoutId);
  if (!w) notFound();

  return <WorkoutDetailView t={t} locale={locale} workout={w} />;
}
