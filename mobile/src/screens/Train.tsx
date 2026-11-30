import { Dumbbell, History as HistoryIcon, ListChecks, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NewPlanButton } from '@/features/training/new-plan-button';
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
          <Button variant="outline" size="sm" className="rounded-full" asChild>
            <Link href="/training/plans">
              <ListChecks className="size-4" />
              {t.training.plans}
            </Link>
          </Button>
          <Button variant="outline" size="sm" className="rounded-full" onClick={onHistory}>
            <HistoryIcon className="size-4" />
            {t.training.history.title}
          </Button>
        </div>
      </div>
      {!training ? (
        <Card className="text-sm text-muted-foreground">{s.needOnce}</Card>
      ) : !plan || !week ? (
        <Card className="text-sm text-muted-foreground">{t.training.noPlans}</Card>
      ) : (
        <WeekLayout
          plan={{ id: plan.id, name: plan.name, days: week.days }}
          t={t}
          todayWeekday={week.todayWeekday}
          showHero={!hasActive}
          slots={{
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
                aria-label={`${d.done ? t.training.repeat : t.training.start}: ${d.name}`}
                onClick={() => onPick(d.id)}
              >
                <Play className="size-4" />
              </Button>
            ),
          }}
        />
      )}
      {plan ? <ShiftDaysControls /> : null}
      {training && !hasActive ? (
        <Button variant="outline" className="h-12 w-full rounded-2xl border-dashed text-base font-semibold" onClick={onFree}>
          <Dumbbell className="size-4" />
          {t.training.freeWorkout}
        </Button>
      ) : null}
    </>
  );
}
