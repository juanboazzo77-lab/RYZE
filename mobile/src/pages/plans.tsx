import type { ComponentProps } from 'react';
import { Capacitor } from '@capacitor/core';
import { PlansView } from '@/features/billing/plans-view';
import { RemoteScreen } from '../online/remote-screen';
import type { PageProps } from './types';

type PlansData = Pick<ComponentProps<typeof PlansView>, 'currentTier' | 'trial' | 'recap' | 'unitSystem'>;

export function PlansPage({ t }: PageProps) {
  // La app siempre muestra la nota de cobro de su tienda, nunca la de la web.
  const store = Capacitor.getPlatform() === 'android' ? 'android' : 'ios';
  return (
    <RemoteScreen<PlansData> action="plans.screen">
      {/* `hasSubscription` es la suscripción de la web: en la app no se administra. */}
      {(data) => <PlansView t={t} {...data} hasSubscription={false} previewPlatform={store} />}
    </RemoteScreen>
  );
}
