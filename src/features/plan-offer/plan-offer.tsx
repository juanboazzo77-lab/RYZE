'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Capacitor } from '@capacitor/core';
import { Check, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { trackFunnel } from '@/features/ads/meta';
import { useT } from '@/i18n/provider';
import { OFFER_DELAY_MS, OFFER_EVERY_HOURS, OFFER_NEXT_PREFIX, offerDue, type PlanOffer } from './offer';
import { offerNotificationsOn, setOfferNotifications, syncOfferNotifications, useCanNotify } from './offer-notifications';

const nextKey = (userId: string) => OFFER_NEXT_PREFIX + userId;

/** El interruptor de la notificación de planes. Apagado hasta que la persona lo prenda (Apple exige que lo elija). */
function NotifySwitch({ offer }: { offer: PlanOffer | null | undefined }) {
  const t = useT();
  const tl = t.planOffer;
  const [on, setOn] = useState(false);
  const [denied, setDenied] = useState(false);
  useEffect(() => setOn(offerNotificationsOn()), []);

  async function change(next: boolean) {
    setDenied(false);
    const result = await setOfferNotifications(next);
    setOn(result);
    if (next && !result) setDenied(true);
    await syncOfferNotifications({ title: tl.notifTitle, body: tl.notifBody }, offer);
  }

  return (
    <div className="w-full space-y-1 text-left">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm">{tl.notify}</p>
        <Switch checked={on} onCheckedChange={(v) => void change(v)} aria-label={tl.notify} />
      </div>
      {denied ? <p className="text-xs text-warning">{tl.notifyDenied}</p> : null}
    </div>
  );
}

/** Fila de Ajustes (sólo app del iPhone) para apagar o prender esas notificaciones. */
export function PlanOfferSetting() {
  const canNotify = useCanNotify();
  if (!canNotify) return null;
  return (
    <Card className="p-3">
      <NotifySwitch offer={undefined} />
    </Card>
  );
}

/** Guarda que ya se vio; false si no toca todavía o no hay dónde anotarlo (saldría cada vez). */
function claimOffer(userId: string, force = false): boolean {
  try {
    if (!force && !offerDue(window.localStorage.getItem(nextKey(userId)), Date.now())) return false;
    window.localStorage.setItem(nextKey(userId), String(Date.now() + OFFER_EVERY_HOURS * 3_600_000));
    return true;
  } catch {
    return false;
  }
}

/** El contenido del cartel "pasate a un plan". */
function OfferDialog({
  offer,
  open,
  onDismiss,
  onPlans,
}: {
  offer: PlanOffer;
  open: boolean;
  onDismiss: () => void;
  onPlans: () => void;
}) {
  const t = useT();
  const tl = t.planOffer;
  const canNotify = useCanNotify();
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onDismiss())}>
      <DialogContent className="items-center text-center">
        <Sparkles className="size-10 text-primary" aria-hidden />
        <DialogTitle className="text-xl font-bold">{tl.title}</DialogTitle>
        <DialogDescription>
          {offer.inTrial ? tl.trialBody.replace('{n}', String(offer.daysLeft)) : tl.endedBody}
        </DialogDescription>
        <ul className="w-full space-y-2 text-left text-sm">
          {tl.benefits.map((b) => (
            <li key={b} className="flex items-start gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span>{b}</span>
            </li>
          ))}
        </ul>
        <Button asChild className="w-full">
          <Link
            href="/settings/plans"
            onClick={() => {
              trackFunnel('oferta_ver_planes');
              onPlans();
            }}
          >
            {tl.cta}
          </Link>
        </Button>
        <Button variant="ghost" className="w-full" onClick={onDismiss}>
          {tl.later}
        </Button>
        {canNotify ? <NotifySwitch offer={offer} /> : null}
      </DialogContent>
    </Dialog>
  );
}

/** El cartel justo después de aceptar la primera rutina. Se cierra y se sigue: la prueba gratis no cambia. */
export function FirstPlanOffer({
  userId,
  offer,
  onDismiss,
  onPlans,
}: {
  userId: string;
  offer: PlanOffer;
  onDismiss: () => void;
  onPlans: () => void;
}) {
  useEffect(() => {
    // Así el del inicio no vuelve a salir hasta mañana.
    claimOffer(userId, true);
    trackFunnel('oferta_mostrada', { origen: 'primer_plan' });
  }, [userId]);
  return <OfferDialog offer={offer} open onDismiss={onDismiss} onPlans={onPlans} />;
}

/**
 * El cartel "pasate a un plan", en el inicio. `offer` es `undefined` cuando todavía no se sabe (sin señal) y `null`
 * cuando no corresponde (ya paga, gimnasio o primer día). Durante la prueba espera a que tenga su primera rutina.
 */
export function PlanOfferPopup({ userId, offer, hasPlan }: { userId: string; offer: PlanOffer | null | undefined; hasPlan: boolean }) {
  const t = useT();
  const tl = t.planOffer;
  const [open, setOpen] = useState(false);
  const known = offer === undefined ? 'unknown' : offer === null ? 'no' : 'yes';
  const tooSoon = Boolean(offer?.inTrial) && !hasPlan;

  // Las notificaciones se reprograman en cada apertura: así llegan sólo a quien dejó de entrar, y se sacan al pagar.
  useEffect(() => {
    void syncOfferNotifications({ title: tl.notifTitle, body: tl.notifBody }, offer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [known, tl.notifTitle, tl.notifBody]);

  useEffect(() => {
    if (known !== 'yes' || tooSoon) return;
    const timer = window.setTimeout(() => {
      // Ni con la app en segundo plano ni arriba de otro cartel.
      if (document.visibilityState !== 'visible' || document.querySelector('[role="dialog"]')) return;
      if (!claimOffer(userId)) return;
      setOpen(true);
      trackFunnel('oferta_mostrada', { origen: 'inicio' });
    }, OFFER_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [known, tooSoon, userId]);

  if (!offer) return null;

  return <OfferDialog offer={offer} open={open} onDismiss={() => setOpen(false)} onPlans={() => setOpen(false)} />;
}
