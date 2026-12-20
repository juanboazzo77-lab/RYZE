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
    expect(await startMeta()).toBe(true);
    expect(fb.enableAdvertiserTracking).toHaveBeenCalled();
    expect(fb.initAppEvents).toHaveBeenCalledTimes(1);
  });

  it('con el permiso rechazado: arranca el SDK sin seguimiento', async () => {
    att.getStatus.mockResolvedValue({ status: 'notDetermined' });
    att.requestPermission.mockResolvedValue({ status: 'denied' });
    const { startMeta } = await load();
    expect(await startMeta()).toBe(true);
    expect(fb.disableAdvertiserTracking).toHaveBeenCalled();
    expect(fb.enableAdvertiserTracking).not.toHaveBeenCalled();
    expect(fb.initAppEvents).toHaveBeenCalledTimes(1);
  });

  it('si el aviso nunca responde: arranca igual a los pocos segundos, sin seguimiento', async () => {
    att.getStatus.mockResolvedValue({ status: 'notDetermined' });
    att.requestPermission.mockReturnValue(new Promise(() => {}));
    const { startMeta } = await load();
    const p = startMeta();
    await vi.advanceTimersByTimeAsync(8500);
    expect(await p).toBe(true);
    expect(fb.disableAdvertiserTracking).toHaveBeenCalled();
    expect(fb.initAppEvents).toHaveBeenCalledTimes(1);
  });

  it('si pedir el permiso falla: arranca igual', async () => {
    att.getStatus.mockResolvedValue({ status: 'notDetermined' });
    att.requestPermission.mockRejectedValue(new Error('boom'));
    const { startMeta } = await load();
    expect(await startMeta()).toBe(true);
    expect(fb.initAppEvents).toHaveBeenCalledTimes(1);
  });

  it('si ya estaba respondido no vuelve a pedir y activa el seguimiento si estaba permitido', async () => {
    att.getStatus.mockResolvedValue({ status: 'authorized' });
    const { startMeta } = await load();
    expect(await startMeta()).toBe(true);
    expect(att.requestPermission).not.toHaveBeenCalled();
    expect(fb.enableAdvertiserTracking).toHaveBeenCalled();
  });

  it('si el SDK falla al arrancar, el próximo evento vuelve a intentarlo', async () => {
    att.getStatus.mockResolvedValue({ status: 'denied' });
    fb.initAppEvents.mockRejectedValueOnce(new Error('sdk'));
    const { startMeta } = await load();
    expect(await startMeta()).toBe(false);
    expect(await startMeta()).toBe(true);
    expect(fb.initAppEvents).toHaveBeenCalledTimes(2);
  });
});
