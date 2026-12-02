import { bridgeAvailable, WidgetBridge } from '@/features/widgets/native';
import { importPhotos, photoStorageAvailable, POSES, type Pose, type ProgressPhoto } from './photo-store';

const DONE_KEY = 'forza.oldPhotosMigrated';
const TRIES_KEY = 'forza.oldPhotosTries';
/** Si no se pudo leer ni a la quinta apertura, se deja de intentar (no se pierde nada: las fotos quedan donde estaban). */
const MAX_TRIES = 5;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // sin almacenamiento: se volverá a intentar la próxima vez
  }
}

/** Sólo entra lo que tiene la forma de una foto de progreso; lo demás se descarta. */
export function toPhoto(raw: unknown): ProgressPhoto | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  if (typeof p.id !== 'string' || p.id.length === 0 || p.id.length > 100) return null;
  if (typeof p.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(p.date)) return null;
  if (typeof p.dataUrl !== 'string' || !p.dataUrl.startsWith('data:image/')) return null;
  const photo: ProgressPhoto = {
    id: p.id,
    date: p.date,
    dataUrl: p.dataUrl,
    createdAt: typeof p.createdAt === 'number' && Number.isFinite(p.createdAt) ? p.createdAt : Date.now(),
  };
  if (typeof p.pose === 'string' && (POSES as string[]).includes(p.pose)) photo.pose = p.pose as Pose;
  return photo;
}

/**
 * Pasa a la app nueva las fotos de progreso que se sacaron con la app anterior. Se hace una sola vez, sin internet y
 * sin borrar nada de donde estaban. Sólo en el iPhone; nunca falla (si no se puede, la próxima apertura lo reintenta
 * unas pocas veces). Devuelve cuántas fotos sumó.
 */
export async function migrateOldPhotos(): Promise<number> {
  try {
    if (!bridgeAvailable() || !photoStorageAvailable()) return 0;
    if (read(DONE_KEY) === '1') return 0;
    const tries = Number(read(TRIES_KEY) ?? '0') || 0;
    if (tries >= MAX_TRIES) return 0;
    write(TRIES_KEY, String(tries + 1));
    // Las versiones del teléfono sin esta función rechazan el pedido: se cuenta como intento y se sigue.
    const result = await WidgetBridge.readOldPhotos();
    const photos = (result.photos ?? []).map(toPhoto).filter((p): p is ProgressPhoto => p !== null);
    const added = await importPhotos(photos);
    write(DONE_KEY, '1');
    return added;
  } catch {
    return 0;
  }
}
