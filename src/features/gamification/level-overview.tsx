import type { Dictionary } from '@/i18n';
import { interpolate } from '@/i18n/interpolate';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { LevelBar } from './level-card';
import { LEVELS, XP, type LevelState } from './levels';

/** En Logros: el nivel actual, cómo sumar XP y la escalera completa. Lo usan la web y la app. */
export function LevelOverview({ t, state }: { t: Dictionary; state: LevelState }) {
  const tl = t.levels;
  const ways = [
    [tl.howWorkout, XP.workoutDay],
    [tl.howRecord, XP.record],
    [tl.howFood, XP.foodDay],
    [tl.howWeigh, XP.weighDay],
    [tl.howAchievement, XP.achievement],
  ] as const;

  return (
    <div className="space-y-3">
      <Card className="border-primary/40 bg-primary/5">
        <CardContent className="flex flex-col items-center gap-2 py-5 text-center">
          <span className="text-5xl" aria-hidden>
            {state.icon}
          </span>
          <p className="text-lg font-bold">
            {interpolate(tl.level, { n: state.level })} · {tl.names[state.level - 1]}
          </p>
          <p className="text-sm tabular-nums text-muted-foreground">{interpolate(tl.xp, { xp: state.xp })}</p>
          <div className="w-full space-y-1.5">
            <LevelBar pct={state.pct} />
            <p className="text-xs text-muted-foreground">
              {state.nextXp === null ? tl.max : interpolate(tl.toNext, { xp: state.remaining, n: state.level + 1 })}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 py-4">
          <h2 className="text-sm font-semibold">{tl.howTitle}</h2>
          {ways.map(([label, points]) => (
            <div key={label} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">{label}</span>
              <span className="shrink-0 font-medium tabular-nums">+{points} XP</span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="py-2">
          <ul className="divide-y">
            {LEVELS.map((l, i) => {
              const reached = i < state.level;
              return (
                <li
                  key={l.xp}
                  aria-current={i + 1 === state.level ? 'step' : undefined}
                  className={cn('flex items-center gap-3 py-2 text-sm', !reached && 'text-muted-foreground')}
                >
                  <span className={cn('text-xl', !reached && 'grayscale opacity-50')} aria-hidden>
                    {l.icon}
                  </span>
                  <span className={cn('flex-1', i + 1 === state.level && 'font-semibold text-primary')}>
                    {i + 1}. {tl.names[i]}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums">{interpolate(tl.xp, { xp: l.xp })}</span>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
