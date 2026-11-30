import type { ComponentProps } from 'react';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ExerciseDemo } from '@/features/training/exercise-demo';
import { ExerciseGuideView } from '@/features/training/exercise-guide-view';
import { exerciseMedia } from '@/features/training/exercise-media';
import { ExerciseProgressView } from '@/features/training/exercise-progress-view';
import { NewPlanButton } from '@/features/training/new-plan-button';
import { PlanEditorView } from '@/features/training/plan-editor';
import { PlanRow } from '@/features/training/plan-row';
import { WorkoutDetailView } from '@/features/training/workout-detail-view';
import { RemoteScreen } from '../online/remote-screen';
import { PageHeader } from '../page-header';
import { useText } from '../strings';
import { Card as Notice } from '../ui';
import type { PageProps } from './types';

const toTraining = (t: PageProps['t']) => ({ href: '/training', label: t.training.title });

function Missing() {
  const s = useText();
  return <Notice className="text-sm text-muted-foreground">{s.notFound}</Notice>;
}

export function PlansListPage({ t }: PageProps) {
  return (
    <div className="space-y-4">
      <PageHeader back={toTraining(t)} title={t.training.plans} />
      <NewPlanButton />
      <RemoteScreen<ComponentProps<typeof PlanRow>['plan'][]> action="training.plans">
        {(plans) =>
          plans.length === 0 ? (
            <Card className="rounded-2xl p-4">
              <EmptyState compact illustration="workout" title={t.training.noPlans} />
            </Card>
          ) : (
            <Card className="divide-y overflow-hidden rounded-2xl">
              {plans.map((p) => (
                <PlanRow key={p.id} plan={p} />
              ))}
            </Card>
          )
        }
      </RemoteScreen>
    </div>
  );
}

export function PlanEditorPage({ t, params }: PageProps) {
  return (
    <div className="space-y-4">
      <PageHeader back={{ href: '/training/plans', label: t.training.plans }} />
      <RemoteScreen<ComponentProps<typeof PlanEditorView>['plan'] | null> action="training.planEditor" args={{ id: params.planId }}>
        {(plan) => (plan ? <PlanEditorView plan={plan} /> : <Missing />)}
      </RemoteScreen>
    </div>
  );
}

export function ExercisePage({ t, params }: PageProps) {
  return (
    <div className="space-y-4">
      <PageHeader back={toTraining(t)} />
      <RemoteScreen<ComponentProps<typeof ExerciseProgressView>['data'] | null> action="training.exercise" args={{ id: params.exerciseId }}>
        {(data) =>
          data ? (
            <div className="space-y-4">
              {exerciseMedia(data.exercise.name) ? (
                <Card className="space-y-2 p-4">
                  <p className="font-semibold">{t.training.guide.demo}</p>
                  <ExerciseDemo name={data.exercise.name} />
                  <p className="text-center text-xs text-muted-foreground">{t.training.guide.demoHint}</p>
                </Card>
              ) : null}
              <ExerciseProgressView data={data} />
              <RemoteScreen<ComponentProps<typeof ExerciseGuideView>['guide'] | null> action="training.exerciseGuide" args={{ id: params.exerciseId }}>
                {(guide) => (guide ? <ExerciseGuideView t={t} guide={guide} /> : null)}
              </RemoteScreen>
            </div>
          ) : (
            <Missing />
          )
        }
      </RemoteScreen>
    </div>
  );
}

export function WorkoutPage({ t, locale, params }: PageProps) {
  return (
    <RemoteScreen<ComponentProps<typeof WorkoutDetailView>['workout'] | null> action="training.workout" args={{ id: params.workoutId }}>
      {(workout) =>
        workout ? (
          <WorkoutDetailView t={t} locale={locale} workout={workout} />
        ) : (
          <div className="space-y-4">
            <PageHeader back={toTraining(t)} />
            <Missing />
          </div>
        )
      }
    </RemoteScreen>
  );
}
