import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { Dictionary } from '@/i18n';
import { TechniqueCheck } from '@/features/technique/technique-check';
import type { ExerciseGuide } from './exercise-guide';

/** Músculos, técnica y alternativas de un ejercicio. La usan la web y la app. */
export function ExerciseGuideView({ t, guide }: { t: Dictionary; guide: ExerciseGuide }) {
  const tg = t.training.guide;
  const muscleLabel = (m: string) => t.training.muscles[m as 'CHEST'] ?? m;

  return (
    <>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{tg.muscles}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-1.5 pt-0">
          <Badge>{muscleLabel(guide.primaryMuscle)}</Badge>
          {guide.secondaryMuscles.map((m) => (
            <Badge key={m} variant="secondary">
              {muscleLabel(m)}
            </Badge>
          ))}
        </CardContent>
      </Card>

      {guide.cues.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{tg.howTo}</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <ol className="list-decimal space-y-1.5 pl-5 text-sm">
              {guide.cues.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ol>
          </CardContent>
        </Card>
      ) : null}

      <TechniqueCheck exerciseId={guide.id} status={guide.technique} />

      {guide.alternatives.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{tg.alternatives}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2 pt-0">
            {guide.alternatives.map((a) => (
              <Link
                key={a.id}
                href={`/training/exercises/${a.id}`}
                className="rounded-full border px-3 py-1 text-sm transition-colors hover:bg-accent"
              >
                {a.name}
              </Link>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </>
  );
}

