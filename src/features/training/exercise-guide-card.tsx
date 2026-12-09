import { requireUser } from '@/server/context';
import { getT } from '@/i18n/server';
import { getExerciseGuide } from './exercise-guide';
import { ExerciseGuideView } from './exercise-guide-view';

/** Async: puede disparar una generación con IA la 1ª vez. Envolver en <Suspense>. */
export async function ExerciseGuideCard({ exerciseId }: { exerciseId: string }) {
  const [{ t }, ctx] = await Promise.all([getT(), requireUser()]);
  const guide = await getExerciseGuide(ctx.profile, exerciseId, ctx.entitlement);
  if (!guide) return null;
  return <ExerciseGuideView t={t} guide={guide} />;
}

export function ExerciseGuideSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-24 animate-pulse rounded-xl bg-secondary" />
      <div className="h-40 animate-pulse rounded-xl bg-secondary" />
    </div>
  );
}
