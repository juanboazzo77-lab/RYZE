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
 * Sólo el nombre del evento y, en las suscripciones, el importe. Se pide el aviso de seguimiento de Apple (ATT) antes de
 * arrancar; el identificador publicitario sólo se manda si la persona lo permite. Si lo rechaza, o todavía no respondió,
 * el SDK arranca igual pero sin seguimiento: Meta recibe los eventos como datos agregados, sin identificador publicitario.
 */

function available(): boolean {
  return (
    Capacitor.isNativePlatform() &&
    Capacitor.getPlatform() === 'ios' &&
    Capacitor.isPluginAvailable('FacebookAnalytics')
  );
}

type Att = 'authorized' | 'denied' | 'restricted' | 'notDetermined' | 'unavailable';

/**
 * Cuánto se espera la respuesta al aviso de Apple antes de arrancar el SDK sin seguimiento. Apple sólo muestra el aviso
 * con la app activa en pantalla: si no se puede mostrar, la respuesta no llega nunca, y antes el SDK quedaba mudo para
 * siempre (era la causa más probable de que Meta no recibiera ningún evento).
 */
const ATT_WAIT_MS = 8000;
/** Si el aviso no llegó a mostrarse (estado sin definir), se vuelve a pedir cuando la app vuelve a estar a la vista. */
const ATT_MAX_RETRIES = 3;
/**
 * Lo que se espera, ya arrancado el SDK, antes de mandar el primer evento. Lo que se mandaba en el mismo instante del
 * arranque (la activación y el diagnóstico del permiso) no llegaba a Meta; lo que se mandaba más tarde, sí. No se pudo
 * confirmar la causa en un teléfono.
 */
const SETTLE_MS = 5000;
/** "Activación de la app". El SDK la registra solo al arrancar, pero en ese instante que se perdía: se manda a mano. */
const ACTIVATE_APP = 'fb_mobile_activate_app';

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function attStatus(): Promise<Att> {
  if (!Capacitor.isPluginAvailable('AppTrackingTransparency')) return 'unavailable';
  try {
    return (await AppTrackingTransparency.getStatus()).status as Att;
  } catch {
    return 'unavailable';
  }
}

/** Aplica la respuesta de Apple: con "permitir", el SDK manda el identificador publicitario; sin él, sólo datos agregados. */
async function applyTracking(status: Att) {
  try {
    if (status === 'authorized') await FacebookAnalytics.enableAdvertiserTracking();
    else await FacebookAnalytics.disableAdvertiserTracking();
  } catch (e) {
    console.warn('[meta] no se pudo aplicar el seguimiento', e);
  }
}

/** Manda un evento directo al plugin (sin pasar por startMeta, que lo está usando para arrancar). */
async function rawLog(event: string, params?: Record<string, string>) {
  try {
    await FacebookAnalytics.logEvent({ event, ...(params ? { params } : {}) });
  } catch {
    // Sin el evento no se pierde nada importante.
  }
}

function whenVisible(): Promise<void> {
  if (typeof document === 'undefined' || document.visibilityState === 'visible') return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', done);
      resolve();
    };
    document.addEventListener('visibilitychange', done);
  });
}

let started: Promise<boolean> | null = null;

/**
 * Arranca el SDK de Meta (activa la app: así se cuenta la instalación) después de pedir el permiso de seguimiento de
 * Apple. El SDK arranca SIEMPRE: si la persona no respondió (el aviso no se mostró o sigue abierto), arranca sin
 * seguimiento publicitario y, cuando responda, se actualiza. Un fallo del aviso ya no deja al SDK mudo.
 */
export function startMeta(): Promise<boolean> {
  if (!available()) return Promise.resolve(false);
  started ??= (async () => {
    try {
      const before = await attStatus();
      let status: Att = before;
      let pending: Promise<Att> | null = null;
      if (before === 'notDetermined') {
        pending = AppTrackingTransparency.requestPermission().then(
          (r) => r.status as Att,
          () => 'notDetermined' as Att,
        );
        const first = await Promise.race([pending, sleep(ATT_WAIT_MS).then(() => 'timeout' as const)]);
        if (first === 'timeout') {
          status = 'notDetermined';
        } else {
          status = first;
          pending = null;
        }
      }
      await applyTracking(status);
      await FacebookAnalytics.initAppEvents();
      // Los eventos que lleguen mientras tanto esperan a que startMeta termine.
      await sleep(SETTLE_MS);
      void rawLog(ACTIVATE_APP);

      // Diagnóstico en Meta: cómo estaba el permiso al abrir, y si la persona lo aceptó después de verlo.
      void rawLog('att_estado', { estado: before });
      if (before === 'notDetermined') void rawLog('att_permiso_pedido');
      if (before === 'notDetermined' && status === 'authorized') void rawLog('att_permiso_aceptado');

      // El aviso sigue abierto (o no llegó a mostrarse): se actualiza apenas haya respuesta.
      if (status === 'notDetermined') {
        void (async () => {
          let answer: Att = pending ? await pending : 'notDetermined';
          for (let i = 0; i < ATT_MAX_RETRIES && answer === 'notDetermined'; i++) {
            await whenVisible();
            await sleep(1500);
            answer = await AppTrackingTransparency.requestPermission().then(
              (r) => r.status as Att,
              () => 'notDetermined' as Att,
            );
          }
          if (answer !== 'notDetermined') {
            await applyTracking(answer);
            if (answer === 'authorized') void rawLog('att_permiso_aceptado');
          }
        })();
      }
      return true;
    } catch (e) {
      console.warn('[meta] no se pudo iniciar', e);
      started = null; // se vuelve a intentar con el próximo evento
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
  | 'primera_comida_registrada'
  | 'oferta_mostrada'
  | 'oferta_ver_planes';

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
  // Se marca como avisado recién con el SDK en marcha: si no arrancó o se cerró la app antes, se avisa la próxima vez.
  if (!(await startMeta())) return;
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
