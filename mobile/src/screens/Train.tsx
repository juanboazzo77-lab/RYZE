import { useContentNames } from '@/lib/content-i18n/use-content-names';
import { Dumbbell, History as HistoryIcon, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card as ListCard } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { NewPlanButton } from '@/features/training/new-plan-button';
import { PlanRow } from '@/features/training/plan-row';
import { ShiftDaysControls } from '@/features/training/shift-days';
import { WEEK_BUTTONS, WeekLayout } from '@/features/training/week-layout';
import type { Dictionary } from '@/i18n';
import type { AppData } from '@/lib/sync/data';
import { weekFromTraining } from '@/lib/sync/week';
import Link from '../online/next-link';
import { useText } from '../strings';
import { useNow } from '../use-now';
import { Card } from '../ui';

export function Train({
  t,
  data,
  hasActive,
  onPick,
  onHistory,
  onFree,
}: {
  /** Empezar un entrenamiento libre. */
  onFree: () => void;
  t: Dictionary;
  data: AppData;
  /** Hay un entrenamiento en curso: no se ofrece empezar otro arriba. */
  hasActive: boolean;
  onPick: (planDayId: string) => void;
  onHistory: () => void;
}) {
  const names = useContentNames();
  const now = useNow();
  const s = useText();
  const training = data.training;
  const plan = training?.plan ?? null;
  const week = plan && training ? weekFromTraining(plan, training.recentWorkouts, data.profile, now) : null;

  return (
    <>
      <div className="space-y-3">
        <h1 className="text-3xl font-extrabold tracking-tight">{t.training.title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <NewPlanButton />
          <Button variant="outline" size="sm" className="rounded-full" onClick={onHistory}>
            <HistoryIcon className="size-4" />
            {t.training.history.title}
          </Button>
        </div>
      </div>
      {!training ? (
        <Card className="text-sm text-muted-foreground">{s.needOnce}</Card>
      ) : !plan || !week ? null : (
        <WeekLayout
          plan={{ id: plan.id, name: plan.name, days: week.days }}
          t={t}
          todayWeekday={week.todayWeekday}
          showHero={!hasActive}
          slots={{
            edit: (
              <Link
                href={`/training/plans/${plan.id}`}
                className="shrink-0 rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground transition-colors active:bg-secondary active:text-foreground"
              >
                {t.common.edit}
              </Link>
            ),
            footer: plan.days.some((d) => d.weekday) ? <ShiftDaysControls /> : null,
            heroStart: (d) => (
              <Button className={WEEK_BUTTONS.heroStart} onClick={() => onPick(d.id)}>
                <Play className="size-4" />
                {t.training.start}
              </Button>
            ),
            heroRepeat: (d) => (
              <Button variant="ghost" className={WEEK_BUTTONS.heroRepeat} onClick={() => onPick(d.id)}>
                {t.training.repeat}
              </Button>
            ),
            dayAction: (d) => (
              <Button
                variant={d.done ? 'outline' : 'default'}
                className={d.done ? WEEK_BUTTONS.dayDone : WEEK_BUTTONS.day}
                aria-label={`${d.done ? t.training.repeat : t.training.start}: ${names.day(d.name)}`}
                onClick={() => onPick(d.id)}
              >
                <Play className="size-4" />
              </Button>
            ),
          }}
        />
      )}
      {training && !hasActive ? (
        <Button variant="outline" className="h-12 w-full rounded-2xl border-dashed text-base font-semibold" onClick={onFree}>
          <Dumbbell className="size-4" />
          {t.training.freeWorkout}
        </Button>
      ) : null}
      {training?.plans ? (
        <div>
          <h2 className="mb-2 mt-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">{t.training.plans}</h2>
          {training.plans.length === 0 ? (
            <ListCard className="rounded-2xl p-4">
              <EmptyState compact illustration="workout" title={t.training.noPlans} />
            </ListCard>
          ) : (
            <ListCard className="divide-y overflow-hidden rounded-2xl">
              {training.plans.map((p) => (
                <PlanRow key={p.id} plan={p} />
              ))}
            </ListCard>
          )}
        </div>
      ) : null}
    </>
  );
}
