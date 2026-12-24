'use client';

import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { notifyNotificationsGranted } from '@/features/notifications/reminder-events';
import { PLAN_BUILD_KEY } from '@/features/coach/plan-building';
import { OFFER_NEXT_PREFIX, OFFER_NOTIFICATION_IDS, OFFER_NOTIFY_KEY, offerNotificationDates, type PlanOffer } from './offer';

/**
 * Notificaciones sobre planes, programadas en el teléfono. Son publicidad: Apple sólo las permite si la persona las
 * activó a propósito y puede apagarlas desde la app, por eso arrancan apagadas.
 */
const available = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('LocalNotifications');

export function useCanNotify(): boolean {
  const [can, setCan] = useState(false);
  useEffect(() => setCan(available()), []);
  return can;
}

export function offerNotificationsOn(): boolean {
  try {
    return window.localStorage.getItem(OFFER_NOTIFY_KEY) === '1';
  } catch {
    return false;
  }
}

/** Prende o apaga. Al prender pide el permiso del teléfono; devuelve cómo quedó. */
export async function setOfferNotifications(on: boolean): Promise<boolean> {
  try {
    if (on) {
      if (!available()) return false;
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      let perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions();
      if (perm.display !== 'granted') return false;
      // Con el permiso dado, también se programan los avisos del coach.
      notifyNotificationsGranted();
    }
    window.localStorage.setItem(OFFER_NOTIFY_KEY, on ? '1' : '0');
    return on;
  } catch {
    return false;
  }
}

/**
 * Deja programadas las notificaciones que correspondan. `offer` en `null` (ya paga) las saca; en `undefined` (no se
 * sabe, por ejemplo sin señal o desde Ajustes) sólo las saca si están apagadas.
 */
export async function syncOfferNotifications(
  text: { title: string; body: string },
  offer: PlanOffer | null | undefined,
): Promise<void> {
  if (!available()) return;
  const on = offerNotificationsOn();
  if (offer === undefined && on) return;
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.cancel({ notifications: OFFER_NOTIFICATION_IDS.map((id) => ({ id })) });
    if (!offer || !on) return;
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
    await LocalNotifications.schedule({
      notifications: offerNotificationDates(new Date()).map((at, i) => ({
        id: OFFER_NOTIFICATION_IDS[i]!,
        title: text.title,
        body: text.body,
        schedule: { at, allowWhileIdle: true },
        extra: { url: '/settings/plans' },
      })),
    });
  } catch (e) {
    console.warn('[oferta] no se pudieron programar las notificaciones', e);
  }
}

/** Al cerrar sesión: nada queda programado ni activado para la cuenta siguiente. */
export async function forgetOfferNotifications(): Promise<void> {
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key === OFFER_NOTIFY_KEY || key === PLAN_BUILD_KEY || key.startsWith(OFFER_NEXT_PREFIX)) window.localStorage.removeItem(key);
    }
  } catch {
    /* sin almacenamiento no hay nada que borrar */
  }
  await syncOfferNotifications({ title: '', body: '' }, null);
}
