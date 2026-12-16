'use client';

import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { useT } from '@/i18n/provider';
import { interpolate } from '@/i18n/interpolate';

/** Segundos desde que arrancó cada paso. El último queda activo hasta que termina. */
const STEP_AT = [0, 8, 20, 34, 48];

/**
 * La espera de la rutina (puede pasar el minuto): en vez de un spinner mudo, se ve el avance paso a paso. Los pasos son
 * una guía de lo que hace el coach, no un progreso exacto.
 */
export function GeneratingView({ days }: { days: number | null }) {
  const t = useT();
  const tp = t.coach.plan;
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const h = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(h);
  }, []);
  const active = STEP_AT.filter((at) => seconds >= at).length - 1;

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-4 py-12 text-center">
      <Loader2 className="size-8 animate-spin text-primary" />
      <p className="text-base font-semibold">{days ? interpolate(tp.generatingPlan, { n: days }) : tp.generatingPlanNoDays}</p>
      <ul className="w-full space-y-2 text-left text-sm">
        {tp.generatingSteps.map((label, i) => (
          <li key={i} className={'flex items-center gap-2.5 ' + (i > active ? 'text-muted-foreground/50' : i < active ? 'text-muted-foreground' : 'font-medium')}>
            {i < active ? (
              <Check className="size-4 shrink-0 text-primary" aria-hidden />
            ) : i === active ? (
              <Loader2 className="size-4 shrink-0 animate-spin text-primary" aria-hidden />
            ) : (
              <span className="size-4 shrink-0 rounded-full border" aria-hidden />
            )}
            {label}
          </li>
        ))}
      </ul>
      <p className="max-w-xs text-xs text-muted-foreground">{tp.generatingStay}</p>
    </div>
  );
}
