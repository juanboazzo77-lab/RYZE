import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';
import { getT } from '@/i18n/server';
import { MetaStart } from '@/features/ads/meta-init';

export const metadata: Metadata = {
  title: {
    default: 'FORZA AI',
    template: '%s · FORZA AI',
  },
  description: 'Alimentación, entrenamiento, progreso y un entrenador con IA en un solo lugar.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'FORZA AI', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0f1115' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  // La app de iPhone dibuja bajo la barra de estado: con `cover` env(safe-area-inset-*) trae los márgenes reales.
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, t } = await getT();

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <Providers locale={locale} t={t}>
          <MetaStart />
          {children}
        </Providers>
      </body>
    </html>
  );
}
