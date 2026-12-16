'use client';

import Link from 'next/link';
import { Check, Circle, Gift } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useI18n } from '@/i18n/provider';
import { interpolate } from '@/i18n/interpolate';
import { FIRST_WEEK, type FirstWeekState, type FirstWeekStepKey } from './first-week';

const HREF: Record<FirstWeekStepKey, string> = {
  plan: '/coach/new-plan',
  train: '/training',
  food: '/nutrition',
  weigh: '/progress',
  return: '/dashboard',
};

/** La lista de la primera semana, en el inicio. Se ve hasta que termina la ventana; si ya la completó, lo festeja. */
export function FirstWeekCard({ state }: { state: FirstWeekState }) {
  const { t } = useI18n();
  const tf = t.firstWeek;
  if (!state.visible) return null;
  const total = state.steps.length;
  const pct = Math.round((state.doneCount / total) * 100);

  if (state.complete) {
    return (
      <Card className="flex items-center gap-3 border-primary/40 bg-primary/5 p-4">
        <Gift className="size-8 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0">
          <p className="font-semibold">{tf.completeTitle}</p>
          <p className="text-sm text-muted-foreground">{interpolate(tf.completeBody, { xp: FIRST_WEEK.bonusXp })}</p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{tf.title}</p>
          <p className="text-xs text-muted-foreground">{interpolate(tf.reward, { xp: FIRST_WEEK.bonusXp })}</p>
        </div>
        <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium tabular-nums">
          {interpolate(tf.progress, { done: state.doneCount, total })}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
      </div>
      <ul className="divide-y text-sm">
        {state.steps.map((step) => {
          const label = interpolate(tf.steps[step.key], { n: step.count, goal: step.goal });
          const row = (
            <span className="flex items-center gap-2.5 py-2">
              {step.done ? (
                <Check className="size-4 shrink-0 text-primary" aria-hidden />
              ) : (
                <Circle className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              )}
              <span className={step.done ? 'text-muted-foreground line-through' : 'font-medium'}>{label}</span>
            </span>
          );
          return <li key={step.key}>{step.done ? row : <Link href={HREF[step.key]}>{row}</Link>}</li>;
        })}
      </ul>
    </Card>
  );
}
