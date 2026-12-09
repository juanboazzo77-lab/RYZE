/**
 * Saca unos cuadros sueltos de un video en el propio aparato (la web o la app), para mandar sólo esos a la IA. El video
 * NO se sube ni se guarda: se lee acá y se descarta.
 *
 * En iPhone los videos vienen en MOV/HEVC y rotados por metadatos; el <video> del navegador los muestra bien y los
 * cuadros salen derechos. En una computadora, HEVC puede no reproducirse: en ese caso falla con `unreadable`.
 */

export const MAX_VIDEO_SECONDS = 30;
const MAX_VIDEO_BYTES = 400 * 1024 * 1024;
const MIN_SECONDS = 1;
const MAX_SIDE = 768;
const JPEG_QUALITY = 0.7;

export type FrameErrorKind = 'unreadable' | 'tooLong' | 'tooShort' | 'tooBig';

export class FrameError extends Error {
  constructor(readonly kind: FrameErrorKind) {
    super(kind);
  }
}

function once<T extends keyof HTMLVideoElementEventMap>(
  video: HTMLVideoElement,
  ok: T,
  ms: number,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => done(new Error('timeout')), ms);
    const onOk = () => done();
    const onErr = () => done(new Error('video error'));
    function done(err?: Error) {
      clearTimeout(timer);
      video.removeEventListener(ok, onOk);
      video.removeEventListener('error', onErr);
      if (err) reject(err);
      else resolve();
    }
    video.addEventListener(ok, onOk);
    video.addEventListener('error', onErr);
  });
}

/** Cuadros repartidos a lo largo del video (sin el primero ni el último instante, que suelen ser el armado y el final). */
export function frameTimes(duration: number, count: number): number[] {
  const start = duration * 0.04;
  const end = duration * 0.96;
  if (count <= 1) return [duration / 2];
  return Array.from({ length: count }, (_, i) => start + ((end - start) * i) / (count - 1));
}

export async function extractFrames(file: File, count = 8): Promise<{ frames: string[]; seconds: number }> {
  if (file.size > MAX_VIDEO_BYTES) throw new FrameError('tooBig');

  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.setAttribute('playsinline', '');
  video.src = url;

  try {
    await once(video, 'loadeddata', 20_000).catch(() => {
      throw new FrameError('unreadable');
    });
    // Los videos grabados desde el navegador (webm) a veces no traen la duración: se la fuerza yendo al final.
    if (video.duration === Infinity) {
      const settled = once(video, 'durationchange', 5_000);
      video.currentTime = 1e7;
      await settled.catch(() => {});
      video.currentTime = 0;
    }
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0 || !video.videoWidth || !video.videoHeight) {
      throw new FrameError('unreadable');
    }
    if (duration < MIN_SECONDS) throw new FrameError('tooShort');
    if (duration > MAX_VIDEO_SECONDS + 1) throw new FrameError('tooLong');

    const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
    const w = Math.max(1, Math.round(video.videoWidth * scale));
    const h = Math.max(1, Math.round(video.videoHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new FrameError('unreadable');

    const frames: string[] = [];
    for (const at of frameTimes(duration, count)) {
      const seeked = once(video, 'seeked', 8_000);
      video.currentTime = at;
      await seeked.catch(() => {
        throw new FrameError('unreadable');
      });
      ctx.drawImage(video, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
      if (!dataUrl.startsWith('data:image/jpeg;base64,')) throw new FrameError('unreadable');
      frames.push(dataUrl);
    }
    return { frames, seconds: Math.round(duration) };
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
