import { toast } from 'sonner';
import { Directory, Filesystem } from '@capacitor/filesystem';
import type { FileSaver } from '@/lib/save-file';
import { APP_TEXT, currentAppLocale } from '../strings';

const base64Of = (data: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error ?? new Error('no se pudo leer'));
    reader.readAsDataURL(data);
  });

/** Abre la hoja de compartir del teléfono y, donde no se puede, guarda el archivo en Documentos. */
export const deviceFileSaver: FileSaver = async (filename, data) => {
  const file = new File([data], filename, { type: data.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      // Cerrar la hoja de compartir no es un error.
      if (e instanceof Error && e.name === 'AbortError') return;
    }
  }
  await Filesystem.writeFile({ path: filename, data: await base64Of(data), directory: Directory.Documents });
  toast.success(`${APP_TEXT[currentAppLocale()].exportSaved} ${filename}`);
};
