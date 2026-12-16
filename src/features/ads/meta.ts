'use client';

import { Capacitor } from '@capacitor/core';
import { FacebookAnalytics, FacebookEventName, FacebookEventParameterName } from '@capgo/capacitor-facebook-analytics';
import { AppTrackingTransparency } from '@capgo/capacitor-app-tracking-transparency';

/**
 * Medición de anuncios con Meta (Instagram / Facebook): instalaciones, registros, pruebas y suscripciones, para poder
 * medir y optimizar las campañas. Sólo en la app de iOS, y sólo si esa versión de la app trae el plugin nativo: la
 * misma web la cargan versiones viejas de la app que no lo tienen, y ahí no hace nada (nunca rompe).
 *
 * Privacidad: no se manda nada que identifique a la persona ni de su salud (ni mail, ni nombre, ni datos del plan).
 * Sólo el nombre del evento y, en las suscripciones, el importe. Y no arranca nada hasta que la persona respondió el
 * aviso de seguimiento de Apple (ATT); si lo rechaza, Meta sólo recibe datos agregados, sin identificador publicitario.
 */

function available(): boolean {
  return (
    Capacitor.isNativePlatform() &&
    Capacitor.getPlatform() === 'ios' &&
    Capacitor.isPluginAvailable('FacebookAnalytics')
  );
}

let started: Promise<boolean> | null = null;

/** Pide el permiso de seguimiento de Apple y arranca el SDK de Meta (activa la app: así se cuenta la instalación). */
export function startMeta(): Promise<boolean> {
  if (!available()) return Promise.resolve(false);
  started ??= (async () => {
    try {
      let allowed = false;
      if (Capacitor.isPluginAvailable('AppTrackingTransparency')) {
        const { status } = await AppTrackingTransparency.requestPermission();
        allowed = status === 'authorized';
      }
      if (allowed) await FacebookAnalytics.enableAdvertiserTracking();
      else await FacebookAnalytics.disableAdvertiserTracking();
      await FacebookAnalytics.initAppEvents();
      return true;
    } catch (e) {
      console.warn('[meta] no se pudo iniciar', e);
      return false;
    }
  })();
  return started;
}

async function log(event: string, opts: { value?: number; currency?: string; params?: Record<string, string> } = {}) {
  if (!(await startMeta())) return;
  try {
    await FacebookAnalytics.logEvent({
      event,
      ...(opts.value !== undefined && opts.currency ? { valueToSum: opts.value, currency: opts.currency } : {}),
      ...(opts.params ? { params: opts.params } : {}),
    });
  } catch (e) {
    console.warn('[meta] no se pudo enviar el evento', event, e);
  }
}

/**
 * Eventos del embudo (registro, rutina, avisos, primer uso). Sin datos de la persona: sólo el nombre del evento y, a lo
 * sumo, un número de paso o de segundos. Los nombres están en español a propósito (así se ven en Meta).
 */
export type FunnelEvent =
  | 'onboarding_iniciado'
  | 'onboarding_paso_completado'
  | 'plan_generacion_iniciada'
  | 'plan_generacion_terminada'
  | 'plan_mostrado'
  | 'push_permiso_pedido'
  | 'push_permiso_aceptado'
  | 'primer_entreno_completado'
  | 'primera_comida_registrada';

export function trackFunnel(event: FunnelEvent, params?: Record<string, string | number>): void {
  if (!available()) return;
  void log(event, params ? { params: Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) } : {});
}

/** Una vez por cuenta y por teléfono (para los "primer…"). */
export function trackFunnelOnce(userId: string, event: FunnelEvent): void {
  if (!available()) return;
  try {
    const key = `forza_meta_${event}_${userId}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
  } catch {
    return;
  }
  trackFunnel(event);
}

const REGISTRATION_FLAG = (userId: string) => `forza_meta_registered_${userId}`;
/** Una cuenta se cuenta como registro nuevo sólo si se creó hace poco: reinstalar la app no suma registros. */
const NEW_ACCOUNT_DAYS = 3;

/**
 * Registro completo e inicio de la prueba gratis: se avisa una sola vez por cuenta y por teléfono, la primera vez que
 * entra a la app después de terminar el registro. La prueba empieza junto con la cuenta, por eso van los dos juntos.
 */
export async function trackRegistration(userId: string, accountCreatedAt: string): Promise<void> {
  if (!available()) return;
  const ageDays = (Date.now() - new Date(accountCreatedAt).getTime()) / 86_400_000;
  if (!(ageDays >= 0 && ageDays <= NEW_ACCOUNT_DAYS)) return;
  try {
    if (localStorage.getItem(REGISTRATION_FLAG(userId))) return;
    localStorage.setItem(REGISTRATION_FLAG(userId), '1');
  } catch {
    // Sin almacenamiento no se puede evitar repetirlo: mejor no avisar que contar de más.
    return;
  }
  await log(FacebookEventName.CompletedRegistration, { params: { [FacebookEventParameterName.RegistrationMethod]: 'email' } });
  await log(FacebookEventName.StartTrial);
}

/** Suscripción comprada en la app: el importe va en la moneda de la tienda (Meta lo convierte a la de la cuenta publicitaria). */
export async function trackSubscription(product: { price?: number; currencyCode?: string }): Promise<void> {
  const value = typeof product.price === 'number' && product.price > 0 ? product.price : undefined;
  const currency = product.currencyCode || undefined;
  await log(FacebookEventName.Subscribe, { value, currency });
  if (value === undefined || !currency || !(await startMeta())) return;
  try {
    await FacebookAnalytics.logPurchase({ amount: value, currency });
  } catch (e) {
    console.warn('[meta] no se pudo enviar la compra', e);
  }
}
