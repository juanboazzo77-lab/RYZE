'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Capacitor } from '@capacitor/core';
import { saveDeviceToken } from './device-token-actions';
import { NOTIFICATIONS_GRANTED_EVENT } from './reminder-events';

/**
 * Avisos remotos (APNs) en la app de iPhone: pide permiso, registra el teléfono en el servidor y abre
 * la pantalla correcta al tocar un aviso. Sin UI; sólo actúa
 * dentro de la app nativa. Los recordatorios del coach siguen siendo locales (device-reminders).
 */
export function NativePush() {
  const router = useRouter();
  // Sube cuando la persona acepta los avisos desde la tarjeta del inicio.
  const [granted, setGranted] = useState(0);
  useEffect(() => {
    const on = () => setGranted((n) => n + 1);
    window.addEventListener(NOTIFICATIONS_GRANTED_EVENT, on);
    return () => window.removeEventListener(NOTIFICATIONS_GRANTED_EVENT, on);
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'ios') return;
    if (!Capacitor.isPluginAvailable('PushNotifications')) return;

    let cancelled = false;
    const handles: Array<{ remove: () => Promise<void> }> = [];

    void (async () => {
      try {
        const { PushNotifications } = await import('@capacitor/push-notifications');
        // El permiso se pide en la tarjeta del inicio (con su explicación), no al abrir la app.
        const perm = await PushNotifications.checkPermissions();
        if (perm.receive !== 'granted' || cancelled) return;

        handles.push(
          await PushNotifications.addListener('registration', (token) => {
            void saveDeviceToken({ token: token.value });
          }),
        );
        handles.push(
          await PushNotifications.addListener('pushNotificationActionPerformed', (event) => {
            const url = (event.notification.data as { url?: unknown } | undefined)?.url;
            // Sólo rutas propias de la app.
            if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) router.push(url);
          }),
        );
        await PushNotifications.register();
      } catch (e) {
        console.error('[native-push]', e instanceof Error ? e.message : e);
      }
    })();

    return () => {
      cancelled = true;
      for (const h of handles) void h.remove();
    };
  }, [router, granted]);

  return null;
}
