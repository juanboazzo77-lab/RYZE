'use client';

import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useI18n } from '@/i18n/provider';
import { trackFunnel } from '@/features/ads/meta';
import { notifyNotificationsGranted } from './reminder-events';

const SNOOZE_KEY = 'forza:notif-ask-until';
const SNOOZE_DAYS = 3;

/**
 * Pide los avisos del teléfono en el momento justo: cuando la rutina ya está armada, con una explicación propia antes del cartel
 * de iPhone (si dice "ahora no" acá, el permiso del sistema no se gasta y se puede volver a ofrecer). Sólo en la app del iPhone.
 */
export function NotificationsAsk({ hasPlan }: { hasPlan: boolean }) {
  const { t } = useI18n();
  const ta = t.notifications.ask;
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!hasPlan) return;
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'ios') return;
    if (!Capacitor.isPluginAvailable('LocalNotifications')) return;
    try {
      if (Number(window.localStorage.getItem(SNOOZE_KEY) ?? 0) > Date.now()) return;
    } catch {
      /* sin almacenamiento se ofrece igual */
    }
    let cancelled = false;
    void import('@capacitor/local-notifications')
      .then(({ LocalNotifications }) => LocalNotifications.checkPermissions())
      .then((p) => {
        if (!cancelled && (p.display === 'prompt' || p.display === 'prompt-with-rationale')) setShow(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [hasPlan]);

  if (!show) return null;

  async function enable() {
    setBusy(true);
    trackFunnel('push_permiso_pedido');
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const p = await LocalNotifications.requestPermissions();
      if (p.display === 'granted') trackFunnel('push_permiso_aceptado');
      if (p.display === 'granted') notifyNotificationsGranted();
    } catch {
      /* si falla, queda para más adelante */
    }
    setShow(false);
  }

  function later() {
    try {
      window.localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 86_400_000));
    } catch {
      /* no se recuerda */
    }
    setShow(false);
  }

  return (
    <Card className="space-y-3 border-primary/40 bg-primary/5 p-4">
      <div className="flex items-start gap-3">
        <Bell className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0">
          <p className="font-semibold">{ta.title}</p>
          <p className="text-sm text-muted-foreground">{ta.body}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={later} disabled={busy}>
          {ta.later}
        </Button>
        <Button onClick={enable} disabled={busy}>
          {ta.cta}
        </Button>
      </div>
    </Card>
  );
}
