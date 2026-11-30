'use client';

import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { PushToggle } from './push-toggle';
import { NativeNotificationsCard } from './native-notifications-card';

/** Web: notificaciones push del navegador. App del teléfono: avisos locales. */
export function NotificationChannel() {
  const [native, setNative] = useState<boolean | null>(null);
  useEffect(() => setNative(Capacitor.isNativePlatform()), []);
  if (native === null) return null;
  return native ? <NativeNotificationsCard /> : <PushToggle />;
}
