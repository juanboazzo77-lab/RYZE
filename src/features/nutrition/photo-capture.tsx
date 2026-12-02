'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { PhotoPicker } from '@/components/form/photo-picker';
import { downscaleImage } from '@/lib/image/downscale';

const MAX_SIDE = 1280;
const JPEG_QUALITY = 0.82;

interface Labels {
  /** Elegir una foto de la galería. */
  add: string;
  /** Sacar la foto con la cámara. */
  shoot: string;
  /** Elegir de la galería (el botón chico de al lado). */
  gallery: string;
  remove: string;
  max: string;
  error: string;
}

/**
 * La foto de la comida: abre la cámara en vivo directo (como el escáner de códigos), con un botón para sacar la foto y
 * otro para elegir una de la galería. Si la cámara no se puede usar (sin permiso, sin cámara), queda el selector de
 * siempre. Devuelve la foto como data URL ya achicada; nunca se guarda.
 */
export function PhotoCapture({
  value,
  onChange,
  labels,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  labels: Labels;
}) {
  const photo = value[0] ?? null;
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<'starting' | 'live' | 'error'>('starting');
  const [busy, setBusy] = useState(false);

  // La cámara está prendida sólo mientras no haya una foto elegida.
  const needCamera = photo === null;
  useEffect(() => {
    if (!needCamera) return;
    let stopped = false;
    let stream: MediaStream | undefined;
    setStatus('starting');
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('sin cámara');
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        const video = videoRef.current;
        if (stopped || !video) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        video.srcObject = stream;
        await video.play().catch(() => undefined);
        if (!stopped) setStatus('live');
      } catch {
        if (!stopped) setStatus('error');
      }
    })();
    return () => {
      stopped = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [needCamera]);

  async function fromGallery(files: FileList | null) {
    const file = files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    setBusy(true);
    try {
      onChange([await downscaleImage(file)]);
    } catch {
      toast.error(labels.error);
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  function shoot() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;
    const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
    const w = Math.max(1, Math.round(video.videoWidth * scale));
    const h = Math.max(1, Math.round(video.videoHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return toast.error(labels.error);
    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    if (!dataUrl.startsWith('data:image/jpeg;base64,')) return toast.error(labels.error);
    onChange([dataUrl]);
  }

  // Ya hay foto: se ve y se puede descartar para volver a la cámara.
  if (photo) {
    return (
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} alt="" className="size-full object-cover" />
        <button
          type="button"
          onClick={() => onChange([])}
          aria-label={labels.remove}
          className="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-black/60 text-white backdrop-blur"
        >
          <X className="size-5" />
        </button>
      </div>
    );
  }

  // Sin cámara: el selector de siempre (elegir de la galería o usar la cámara del sistema).
  if (status === 'error') {
    return <PhotoPicker large value={value} onChange={onChange} max={1} labels={labels} />;
  }

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl bg-black">
      <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => void fromGallery(e.target.files)} />
      <video ref={videoRef} playsInline muted autoPlay className="size-full object-cover" />
      {status === 'starting' || busy ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40">
          <Loader2 className="size-6 animate-spin text-white" />
        </div>
      ) : null}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/60 to-transparent px-6 pb-5 pt-10">
        <button
          type="button"
          disabled={busy}
          onClick={() => fileInput.current?.click()}
          aria-label={labels.gallery}
          className="grid size-12 place-items-center rounded-full bg-white/20 text-white backdrop-blur active:bg-white/40"
        >
          <ImagePlus className="size-6" />
        </button>
        <button
          type="button"
          disabled={status !== 'live' || busy}
          onClick={shoot}
          aria-label={labels.shoot}
          className="grid size-[72px] place-items-center rounded-full border-4 border-white bg-transparent disabled:opacity-50"
        >
          <span className="size-14 rounded-full bg-white active:scale-90" />
        </button>
        <span className="size-12" aria-hidden />
      </div>
    </div>
  );
}
