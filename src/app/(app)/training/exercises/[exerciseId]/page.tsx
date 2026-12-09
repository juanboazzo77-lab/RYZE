import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { requireUser } from '@/server/context';
import { getT } from '@/i18n/server';
import { getExerciseProgress } from '@/features/training/history-queries';
import { ExerciseProgressView } from '@/features/training/exercise-progress-view';
import { ExerciseDemo } from '@/features/training/exercise-demo';
import { exerciseMedia } from '@/features/training/exercise-media';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ExerciseGuideCard,
  ExerciseGuideSkeleton,
} from '@/features/training/exercise-guide-card';

// La corrección de técnica con video espera a la IA: hace falta más tiempo que el normal.
export const maxDuration = 60;

export const metadata: Metadata = { title: 'Progreso del ejercicio' };

const RANGE_DAYS: Record<string, number> = { '30': 30, '90': 90, '180': 180, '365': 365, all: 3650 };

export default async function ExerciseProgressPage({
  params,
  searchParams,
}: {
  params: Promise<{ exerciseId: string }>;
  searchParams: Promise<{ range?: string }>;
}) {
  const [{ t }, ctx, { exerciseId }, sp] = await Promise.all([
    getT(),
    requireUser(),
    params,
    searchParams,
  ]);
  const days = RANGE_DAYS[sp.range ?? '365'] ?? 365;
  const data = await getExerciseProgress(ctx.profile, exerciseId, days);
  if (!data) notFound();

  return (
    <div className="space-y-4">
      <Link
        href="/training/history"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" />
        {t.training.history.title}
      </Link>
      {exerciseMedia(data.exercise.name) ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t.training.guide.demo}</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <ExerciseDemo name={data.exercise.name} />
            <p className="mt-2 text-center text-xs text-muted-foreground">{t.training.guide.demoHint}</p>
          </CardContent>
        </Card>
      ) : null}

      <ExerciseProgressView data={data} />

      <Suspense fallback={<ExerciseGuideSkeleton />}>
        <ExerciseGuideCard exerciseId={exerciseId} />
      </Suspense>
    </div>
  );
}
