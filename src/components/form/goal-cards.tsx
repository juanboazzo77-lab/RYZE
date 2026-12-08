'use client';

import { Check } from 'lucide-react';
import type { PrimaryGoal } from '@prisma/client';
import { useT } from '@/i18n/provider';
import { GOAL_OPTIONS } from '@/lib/domain-options';
import { toggleGoal } from '@/lib/goals';
import { cn } from '@/lib/utils';

/** Objetivos en tarjetas: se pueden elegir dos, mientras no se contradigan. */
export function GoalCards({ value, onChange }: { value: PrimaryGoal[]; onChange: (goals: PrimaryGoal[]) => void }) {
  const t = useT();
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {GOAL_OPTIONS.map((goal) => {
        const active = value.includes(goal);
        return (
          <button
            key={goal}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(toggleGoal(value, goal))}
            className={cn(
              'flex items-center gap-3 rounded-lg border p-3 text-left transition-colors',
              'hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              active && 'border-primary bg-accent',
            )}
          >
            <span
              className={cn(
                'grid size-5 shrink-0 place-items-center rounded-full border',
                active && 'border-primary bg-primary text-primary-foreground',
              )}
            >
              <Check className={cn('size-3', !active && 'opacity-0')} />
            </span>
            <span className="text-sm font-medium">{t.enums.primaryGoal[goal]}</span>
          </button>
        );
      })}
    </div>
  );
}
