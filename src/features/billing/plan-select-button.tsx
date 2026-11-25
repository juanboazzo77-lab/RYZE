'use client';

import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { getCurrentOfferingPackages, purchasePackage } from './purchases-client';
import { trackSubscription } from '@/features/ads/meta';
import { createCheckoutAction, syncMyEntitlementAction } from './actions';
import type { PlanDuration } from './plan-durations';

/**
 * Botón "Elegir plan" para BASIC/PRO/COACH. Nativo (Capacitor): compra real
 * vía RevenueCat (StoreKit/Play Billing) contra el paquete `{tier}_{duration}`
 * del offering `default`. Web: Lemon Squeezy Checkout (si está configurado) —
 * si no, avisa que hay que abrir la app instalada.
 */
export function PlanSelectButton({
  tier,
  duration,
  label,
  comingSoonMessage,
  purchasingLabel,
  successMessage,
  errorMessage,
  variant = 'outline',
}: {
  tier: 'BASIC' | 'GYM' | 'PRO' | 'COACH';
  duration: PlanDuration;
  label: string;
  comingSoonMessage: string;
  purchasingLabel: string;
  successMessage: string;
  errorMessage: string;
  variant?: 'default' | 'outline';
}) {
  const [loading, setLoading] = useState(false);
  const packageId = `${tier.toLowerCase()}_${duration}`;

  async function handleClick() {
    if (!Capacitor.isNativePlatform()) {
      setLoading(true);
      try {
        const res = await createCheckoutAction(tier, duration);
        if (res.url) {
          window.location.href = res.url;
          return;
        }
        toast.message(comingSoonMessage);
      } finally {
        setLoading(false);
      }
      return;
    }
    setLoading(true);
    try {
      const packages = await getCurrentOfferingPackages();
      const pkg = packages.find((p) => p.identifier === packageId);
      if (!pkg) {
        // Sin el paquete no hay nada que comprar: o RevenueCat no tiene el offering cargado o los
        // identificadores no coinciden. Se muestra qué llegó para poder distinguirlo.
        const found = packages.map((p) => p.identifier).join(', ') || 'sin paquetes';
        toast.error(`${errorMessage} (falta ${packageId}; hay: ${found})`);
        return;
      }
      await purchasePackage(pkg);
      // Para medir los anuncios (Meta). No espera ni puede fallar la compra.
      void trackSubscription(pkg.product);
      await syncMyEntitlementAction();
      toast.success(successMessage);
    } catch (e) {
      const err = e as { userCancelled?: boolean; code?: string | number; message?: string };
      if (!err.userCancelled) {
        const detail = [err.code, err.message].filter(Boolean).join(' · ');
        toast.error(detail ? `${errorMessage} (${detail})` : errorMessage);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button type="button" variant={variant} className="w-full" disabled={loading} onClick={handleClick}>
      {loading ? purchasingLabel : label}
    </Button>
  );
}
