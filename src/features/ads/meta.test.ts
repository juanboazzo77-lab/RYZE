import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * El SDK de Meta tiene que arrancar siempre, también cuando el aviso de seguimiento de Apple no se muestra o no
 * responde (antes quedaba mudo y Meta no recibía ningún evento).
 */
const att = {
  getStatus: vi.fn(),
  requestPermission: vi.fn(),
};
const fb = {
  initAppEvents: vi.fn(async () => {}),
  logEvent: vi.fn(async () => {}),
  logPurchase: vi.fn(async () => {}),
  enableAdvertiserTracking: vi.fn(async () => {}),
  disableAdvertiserTracking: vi.fn(async () => {}),
};

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => true,
    getPlatform: () => 'ios',
    isPluginAvailable: () => true,
  },
}));
vi.mock('@capgo/capacitor-app-tracking-transparency', () => ({ AppTrackingTransparency: att }));
vi.mock('@capgo/capacitor-facebook-analytics', () => ({
  FacebookAnalytics: fb,
  FacebookEventName: { CompletedRegistration: 'fb_mobile_complete_registration', StartTrial: 'StartTrial', Subscribe: 'Subscribe' },
  FacebookEventParameterName: { RegistrationMethod: 'fb_registration_method' },
}));

async function load() {
  vi.resetModules();
  return import('./meta');
}

/** Deja pasar las esperas del arranque (el aviso de Apple y los segundos previos al primer evento). */
async function terminar<T>(p: Promise<T>): Promise<T> {
  await vi.advanceTimersByTimeAsync(15_000);
  return p;
}

describe('startMeta', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    for (const f of [...Object.values(att), ...Object.values(fb)]) f.mockClear();
    fb.initAppEvents.mockImplementation(async () => {});
    vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: vi.fn(), removeEventListener: vi.fn() });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('con el permiso aceptado: activa el seguimiento y arranca el SDK', async () => {
    att.getStatus.mockResolvedValue({ status: 'notDetermined' });
    att.requestPermission.mockResolvedValue({ status: 'authorized' });
    const { startMeta } = await load();
    expect(await terminar(startMeta())).toBe(true);
    expect(fb.enableAdvertiserTracking).toHaveBeenCalled();
    expect(fb.initAppEvents).toHaveBeenCalledTimes(1);
  });

  it('con el permiso rechazado: arranca el SDK sin seguimiento', async () => {
    att.getStatus.mockResolvedValue({ status: 'notDetermined' });
    att.requestPermission.mockResolvedValue({ status: 'denied' });
    const { startMeta } = await load();
    expect(await terminar(startMeta())).toBe(true);
    expect(fb.disableAdvertiserTracking).toHaveBeenCalled();
    expect(fb.enableAdvertiserTracking).not.toHaveBeenCalled();
    expect(fb.initAppEvents).toHaveBeenCalledTimes(1);
  });

  it('si el aviso nunca responde: arranca igual a los pocos segundos, sin seguimiento', async () => {
    att.getStatus.mockResolvedValue({ status: 'notDetermined' });
    att.requestPermission.mockReturnValue(new Promise(() => {}));
    const { startMeta } = await load();
    expect(await terminar(startMeta())).toBe(true);
    expect(fb.disableAdvertiserTracking).toHaveBeenCalled();
    expect(fb.initAppEvents).toHaveBeenCalledTimes(1);
  });

  it('si pedir el permiso falla: arranca igual', async () => {
    att.getStatus.mockResolvedValue({ status: 'notDetermined' });
    att.requestPermission.mockRejectedValue(new Error('boom'));
    const { startMeta } = await load();
    expect(await terminar(startMeta())).toBe(true);
    expect(fb.initAppEvents).toHaveBeenCalledTimes(1);
  });

  it('si ya estaba respondido no vuelve a pedir y activa el seguimiento si estaba permitido', async () => {
    att.getStatus.mockResolvedValue({ status: 'authorized' });
    const { startMeta } = await load();
    expect(await terminar(startMeta())).toBe(true);
    expect(att.requestPermission).not.toHaveBeenCalled();
    expect(fb.enableAdvertiserTracking).toHaveBeenCalled();
  });

  it('si el SDK falla al arrancar, el próximo evento vuelve a intentarlo', async () => {
    att.getStatus.mockResolvedValue({ status: 'denied' });
    fb.initAppEvents.mockRejectedValueOnce(new Error('sdk'));
    const { startMeta } = await load();
    expect(await terminar(startMeta())).toBe(false);
    expect(await terminar(startMeta())).toBe(true);
    expect(fb.initAppEvents).toHaveBeenCalledTimes(2);
  });

  it('la activación la registra el SDK: no se manda a mano (saldría dos veces)', async () => {
    att.getStatus.mockResolvedValue({ status: 'authorized' });
    const { startMeta } = await load();
    await terminar(startMeta());
    expect(fb.logEvent).not.toHaveBeenCalledWith({ event: 'fb_mobile_activate_app' });
    // Sin el registro automático no habría quién la mande.
    const plist = readFileSync('ios/App/App/Info.plist', 'utf8');
    expect(plist).toMatch(/<key>FacebookAutoLogAppEventsEnabled<\/key>\s*<true\/>/);
  });

  it('el registro no queda marcado como avisado si el SDK no arrancó', async () => {
    const guardado = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => guardado.get(k) ?? null,
      setItem: (k: string, v: string) => void guardado.set(k, v),
    });
    att.getStatus.mockResolvedValue({ status: 'authorized' });
    fb.initAppEvents.mockRejectedValueOnce(new Error('sdk'));
    const { trackRegistration } = await load();
    await terminar(trackRegistration('u1', new Date().toISOString()));
    expect(guardado.size).toBe(0);
    await terminar(trackRegistration('u1', new Date().toISOString()));
    expect(guardado.size).toBe(1);
    expect(fb.logEvent).toHaveBeenCalledWith(expect.objectContaining({ event: 'StartTrial' }));
  });
});
