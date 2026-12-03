import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'sonner';
import { MetaStart } from '@/features/ads/meta-init';
import { migrateOldPhotos } from '@/features/progress/photos/migrate-old';
import { setFileSaver } from '@/lib/save-file';
import { App } from './App';
import { deviceFileSaver } from './platform/save-file';
import './styles.css';
import { applyStoredTheme } from './theme';

applyStoredTheme();
setFileSaver(deviceFileSaver);
// Las fotos de progreso que se sacaron con la app anterior pasan solas a esta (una vez, sin internet).
void migrateOldPhotos();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    {/* Medición de anuncios (Meta): cuenta la instalación apenas se abre, también antes de iniciar sesión. */}
    <MetaStart />
    {/* Los mismos avisos que la web. */}
    <Toaster
      position="top-center"
      offset="calc(env(safe-area-inset-top) + 12px)"
      mobileOffset="calc(env(safe-area-inset-top) + 12px)"
      toastOptions={{ classNames: { toast: '!bg-card !text-card-foreground !border !shadow-lg' } }}
    />
  </StrictMode>,
);
