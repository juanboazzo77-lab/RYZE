import { beforeEach, describe, expect, it, vi } from 'vitest';

const readOldPhotos = vi.fn();
const importPhotos = vi.fn();
let bridge = true;

vi.mock('@/features/widgets/native', () => ({
  bridgeAvailable: () => bridge,
  WidgetBridge: { readOldPhotos: () => readOldPhotos() },
}));
vi.mock('./photo-store', async (orig) => ({
  ...(await orig<typeof import('./photo-store')>()),
  photoStorageAvailable: () => true,
  importPhotos: (p: unknown) => importPhotos(p),
}));

import { migrateOldPhotos, toPhoto } from './migrate-old';

const good = { id: 'a1', date: '2026-10-01', pose: 'front', dataUrl: 'data:image/jpeg;base64,AAAA', createdAt: 5 };

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

beforeEach(() => {
  readOldPhotos.mockReset();
  importPhotos.mockReset();
  importPhotos.mockImplementation(async (p: unknown[]) => p.length);
  bridge = true;
  vi.stubGlobal('localStorage', fakeStorage());
});

describe('toPhoto', () => {
  it('acepta una foto bien formada y conserva su id, día y pose', () => {
    expect(toPhoto(good)).toEqual(good);
  });

  it('las fotos de la revisión semanal no traen pose', () => {
    const { pose: _pose, ...sinPose } = good;
    expect(toPhoto(sinPose)).toEqual(sinPose);
  });

  it('descarta lo que no tiene la forma de una foto', () => {
    expect(toPhoto(null)).toBeNull();
    expect(toPhoto({ ...good, id: '' })).toBeNull();
    expect(toPhoto({ ...good, date: '1/10/2026' })).toBeNull();
    expect(toPhoto({ ...good, dataUrl: 'https://x.com/a.jpg' })).toBeNull();
    expect(toPhoto({ ...good, dataUrl: 5 })).toBeNull();
  });

  it('ignora una pose desconocida y completa la fecha de creación faltante', () => {
    const p = toPhoto({ ...good, pose: 'arriba', createdAt: 'x' });
    expect(p?.pose).toBeUndefined();
    expect(typeof p?.createdAt).toBe('number');
  });
});

describe('migrateOldPhotos', () => {
  it('suma las fotos viejas y no vuelve a intentarlo', async () => {
    readOldPhotos.mockResolvedValue({ photos: [good, { id: 'roto' }, { ...good, id: 'a2' }], found: true });
    expect(await migrateOldPhotos()).toBe(2);
    expect(importPhotos).toHaveBeenCalledTimes(1);
    expect((importPhotos.mock.calls[0]![0] as { id: string }[]).map((p) => p.id)).toEqual(['a1', 'a2']);
    expect(await migrateOldPhotos()).toBe(0);
    expect(readOldPhotos).toHaveBeenCalledTimes(1);
  });

  it('si no había fotos viejas lo da por hecho', async () => {
    readOldPhotos.mockResolvedValue({ photos: [], found: false });
    expect(await migrateOldPhotos()).toBe(0);
    await migrateOldPhotos();
    expect(readOldPhotos).toHaveBeenCalledTimes(1);
  });

  it('si no se pudo leer, lo reintenta en la próxima apertura pero sólo unas pocas veces', async () => {
    readOldPhotos.mockRejectedValue(new Error('no'));
    for (let i = 0; i < 8; i++) expect(await migrateOldPhotos()).toBe(0);
    expect(readOldPhotos).toHaveBeenCalledTimes(5);
  });

  it('no hace nada fuera del iPhone con la app nueva', async () => {
    bridge = false;
    expect(await migrateOldPhotos()).toBe(0);
    expect(readOldPhotos).not.toHaveBeenCalled();
  });
});
