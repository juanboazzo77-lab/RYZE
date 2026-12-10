'use client';

import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useI18n } from '@/i18n/provider';

/** Pantalla para escribir la reseña en el App Store (abre la tienda, no hace falta nada nativo). */
export const RATE_URL = 'https://apps.apple.com/app/id6812473503?action=write-review';

/** Sólo la app del iPhone tiene a dónde valorar; en la web no se muestra nada. */
function useIsIosApp(): boolean {
  const [ios, setIos] = useState(false);
  useEffect(() => {
    setIos(Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios');
  }, []);
  return ios;
}

/** Fila fija en Ajustes. */
export function RateAppCard() {
  const { t } = useI18n();
  const ios = useIsIosApp();
  if (!ios) return null;
  return (
    <a href={RATE_URL} target="_blank" rel="noreferrer" className="block">
      <Card className="flex items-center gap-3 p-3">
        <Star className="size-5 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{t.rating.rowTitle}</p>
          <p className="text-xs text-muted-foreground">{t.rating.rowDesc}</p>
        </div>
      </Card>
    </a>
  );
}

const askedKey = (userId: string) => `forza:rate-asked:${userId}`;

/**
 * Pregunta una sola vez por aparato, justo después de festejar un nivel (cuando la persona está contenta).
 * `ready` es true cuando el festejo ya se cerró.
 */
export function RateAppAsk({ userId, ready }: { userId: string; ready: boolean }) {
  const { t } = useI18n();
  const ios = useIsIosApp();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!ready || !ios) return;
    try {
      if (window.localStorage.getItem(askedKey(userId))) return;
      window.localStorage.setItem(askedKey(userId), '1');
      setOpen(true);
    } catch {
      /* sin almacenamiento no se pregunta, así no se repite en cada apertura */
    }
  }, [ready, ios, userId]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="items-center text-center">
        <Star className="size-10 text-primary" aria-hidden />
        <DialogTitle className="text-xl font-bold">{t.rating.title}</DialogTitle>
        <DialogDescription>{t.rating.body}</DialogDescription>
        <Button asChild className="w-full">
          <a href={RATE_URL} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>
            {t.rating.cta}
          </a>
        </Button>
        <Button variant="ghost" className="w-full" onClick={() => setOpen(false)}>
          {t.rating.later}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
