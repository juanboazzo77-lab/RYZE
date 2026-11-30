import type { Metadata } from 'next';
import { CheckCircle2 } from 'lucide-react';
import { getT } from '@/i18n/server';

export const metadata: Metadata = { title: 'Email confirmado' };

/** Donde termina el enlace de confirmación de quien creó la cuenta desde la app. */
export default async function EmailConfirmedPage() {
  const { t } = await getT();
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-4 px-6 text-center">
      <CheckCircle2 className="size-12 text-primary" />
      <h1 className="text-2xl font-bold tracking-tight">{t.auth.confirmedTitle}</h1>
      <p className="text-sm text-muted-foreground">{t.auth.confirmedText}</p>
    </main>
  );
}
