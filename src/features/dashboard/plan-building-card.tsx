'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { trackFunnel } from '@/features/ads/meta';
import { latestPlanDraftAction } from '@/features/coach/actions';
import { clearPlanBuilding, markPlanBuilding, PLAN_BUILD_SLOW_MS, planBuildingSince } from '@/features/coach/plan-building';
import { useT } from '@/i18n/provider';

const POLL_MS = 4000;
type State = 'none' | 'building' | 'ready' | 'failed';

/**
 * El lugar de "empezá con una rutina" mientras la primera se está armando: avisa que está en camino, y cuando llega
 * lleva a revisarla. Si no hay nada en camino muestra `children`. `start` viene del alta recién terminada.
 */
export function PlanBuildingCard({ start = false, children }: { start?: boolean; children: ReactNode }) {
  const t = useT();
  const tb = t.dashboard.planBuilding;
  const [state, setState] = useState<State>('none');

  useEffect(() => {
    if (start) {
      if (markPlanBuilding()) trackFunnel('plan_generacion_iniciada');
      // Así recargar la página más tarde no vuelve a anunciar una rutina en camino.
      window.history.replaceState(null, '', window.location.pathname);
    }
    const since = planBuildingSince();
    if (!since) return;
    let timer = 0;
    let stopped = false;
    let waited = false;
    setState('building');
    async function check() {
      let found = false;
      try {
        const res = await latestPlanDraftAction();
        found = Boolean(res.ok && res.data);
      } catch {
        /* sin señal: se vuelve a probar */
      }
      if (stopped) return;
      if (found) {
        if (waited) trackFunnel('plan_generacion_terminada', { segundos_que_tardo: Math.round((Date.now() - since!) / 1000) });
        setState('ready');
        return;
      }
      waited = true;
      if (Date.now() - since! > PLAN_BUILD_SLOW_MS) setState('failed');
      // Aun dada por fallada se sigue mirando: puede llegar igual.
      timer = window.setTimeout(() => void check(), Date.now() - since! > PLAN_BUILD_SLOW_MS ? POLL_MS * 4 : POLL_MS);
    }
    void check();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [start]);

  if (state === 'none') return <>{children}</>;

  const [title, body] =
    state === 'building' ? [tb.title, tb.body] : state === 'ready' ? [tb.readyTitle, tb.readyBody] : [tb.failedTitle, tb.failedBody];

  return (
    <div className="rounded-xl border border-primary/40 bg-primary/5 p-4" role="status">
      <div className="flex items-start gap-3">
        {state === 'building' ? (
          <Loader2 className="mt-0.5 size-5 shrink-0 animate-spin text-primary" aria-hidden />
        ) : (
          <Sparkles className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        )}
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="font-semibold">{title}</p>
            <p className="text-sm text-muted-foreground">{body}</p>
          </div>
          {state === 'ready' ? (
            <Button asChild size="sm">
              <Link href="/coach/new-plan">{tb.readyCta}</Link>
            </Button>
          ) : null}
          {state === 'failed' ? (
            <Button asChild size="sm">
              <Link href="/coach/new-plan?auto=1" onClick={clearPlanBuilding}>
                {tb.failedCta}
              </Link>
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
