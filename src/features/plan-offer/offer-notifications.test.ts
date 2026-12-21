import { beforeEach, describe, expect, it, vi } from 'vitest';

const plugin = {
  checkPermissions: vi.fn(),
  requestPermissions: vi.fn(),
  cancel: vi.fn(),
  schedule: vi.fn(),
};
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true, isPluginAvailable: () => true } }));
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: plugin }));
vi.mock('@/features/notifications/reminder-events', () => ({ notifyNotificationsGranted: vi.fn() }));

const { forgetOfferNotifications, offerNotificationsOn, setOfferNotifications, syncOfferNotifications } = await import('./offer-notifications');

const text = { title: 't', body: 'b' };
const offer = { inTrial: true, daysLeft: 3 };

beforeEach(() => {
  // Las claves quedan como propiedades del objeto, como en el localStorage real.
  const storage: Record<string, string> = {};
  Object.defineProperties(storage, {
    getItem: { value: (k: string) => storage[k] ?? null },
    setItem: { value: (k: string, v: string) => void (storage[k] = v) },
    removeItem: { value: (k: string) => void delete storage[k] },
  });
  vi.stubGlobal('window', { localStorage: storage });
  vi.clearAllMocks();
  plugin.checkPermissions.mockResolvedValue({ display: 'granted' });
});

describe('notificaciones de planes', () => {
  it('arrancan apagadas: no se programa nada', async () => {
    await syncOfferNotifications(text, offer);
    expect(offerNotificationsOn()).toBe(false);
    expect(plugin.schedule).not.toHaveBeenCalled();
  });

  it('al prenderlas se programan tres que llevan a los planes', async () => {
    expect(await setOfferNotifications(true)).toBe(true);
    await syncOfferNotifications(text, offer);
    const { notifications } = plugin.schedule.mock.calls[0]![0];
    expect(notifications).toHaveLength(3);
    expect(notifications[0].extra.url).toBe('/settings/plans');
  });

  it('si el teléfono niega el permiso, quedan apagadas', async () => {
    plugin.checkPermissions.mockResolvedValue({ display: 'prompt' });
    plugin.requestPermissions.mockResolvedValue({ display: 'denied' });
    expect(await setOfferNotifications(true)).toBe(false);
    expect(offerNotificationsOn()).toBe(false);
  });

  it('al pagar se sacan; sin saber el plan (sin señal) se dejan como estaban', async () => {
    await setOfferNotifications(true);
    await syncOfferNotifications(text, undefined);
    expect(plugin.cancel).not.toHaveBeenCalled();
    await syncOfferNotifications(text, null);
    expect(plugin.cancel).toHaveBeenCalledTimes(1);
    expect(plugin.schedule).not.toHaveBeenCalled();
  });

  it('al cerrar sesión se apagan y se cancelan', async () => {
    await setOfferNotifications(true);
    window.localStorage.setItem('forza:offer-next:u1', '1');
    await forgetOfferNotifications();
    expect(Object.keys(window.localStorage)).toEqual([]);
    expect(plugin.cancel).toHaveBeenCalled();
  });
});
