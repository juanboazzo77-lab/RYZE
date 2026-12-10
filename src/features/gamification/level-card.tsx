'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useI18n } from '@/i18n/provider';
import { interpolate } from '@/i18n/interpolate';
import { RateAppAsk } from '@/features/rating/rate-app';
import type { LevelState } from './levels';

export function LevelBar({ pct }: { pct: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
      <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
    </div>
  );
}

/**
 * El nivel en el inicio. Si subió desde la última vez que se vio en este aparato, lo festeja una sola vez.
 */
export function LevelCard({ userId, state }: { userId: string; state: LevelState }) {
  const { t } = useI18n();
  const tl = t.levels;
  const name = tl.names[state.level - 1] ?? '';
  const [celebrate, setCelebrate] = useState(false);
  // Sólo se pregunta si hubo festejo y ya se cerró.
  const [celebrated, setCelebrated] = useState(false);
  const closeCelebration = (open: boolean) => {
    if (!open && celebrate) setCelebrated(true);
    setCelebrate(open);
  };

  useEffect(() => {
    try {
      const key = `forza:level:${userId}`;
      const stored = window.localStorage.getItem(key);
      // Se guarda el más alto: borrar un registro y volver a cargarlo no festeja de nuevo.
      if (stored !== null && state.level <= Number(stored)) return;
      window.localStorage.setItem(key, String(state.level));
      // La primera vez sólo se anota: nadie "sube" por actualizar la app.
      if (stored !== null) setCelebrate(true);
    } catch {
      /* sin almacenamiento no hay festejo */
    }
  }, [userId, state.level]);

  return (
    <>
      <Link href="/progress/achievements" className="block">
        <Card className="flex items-center gap-3 p-3">
          <span className="text-3xl" aria-hidden>
            {state.icon}
          </span>
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="truncate text-sm font-semibold">
              {interpolate(tl.level, { n: state.level })} · {name}
            </p>
            <LevelBar pct={state.pct} />
            <p className="truncate text-xs text-muted-foreground">
              {state.nextXp === null ? tl.max : interpolate(tl.toNext, { xp: state.remaining, n: state.level + 1 })}
            </p>
          </div>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </Card>
      </Link>

      <Dialog open={celebrate} onOpenChange={closeCelebration}>
        <DialogContent className="items-center text-center">
          <span className="text-6xl" aria-hidden>
            {state.icon}
          </span>
          <DialogTitle className="text-xl font-bold">{tl.upTitle}</DialogTitle>
          <DialogDescription>{interpolate(tl.upBody, { n: state.level, name })}</DialogDescription>
          <Button className="w-full" onClick={() => closeCelebration(false)}>
            {tl.upCta}
          </Button>
        </DialogContent>
      </Dialog>
      <RateAppAsk userId={userId} ready={celebrated} />
    </>
  );
}
