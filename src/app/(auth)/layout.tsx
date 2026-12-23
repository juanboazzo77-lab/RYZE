import Link from 'next/link';
import Image from 'next/image';
import { getT } from '@/i18n/server';
import { AuthLanguage } from './language';
import { WidgetClear } from '@/features/widgets/widget-sync';

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getT();

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-background px-4 pb-10 pt-[calc(4rem+env(safe-area-inset-top))]">
      <AuthLanguage className="absolute right-4 top-[calc(0.75rem+env(safe-area-inset-top))]" />
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-2xl font-bold tracking-tight"
          >
            <span className="grid size-12 place-items-center rounded-xl border bg-white p-1.5 shadow-sm">
              <Image src="/brand/logo.png" alt="" width={36} height={36} priority />
            </span>
            {t.common.appName}
          </Link>
          <p className="mt-3 text-sm text-muted-foreground">{t.auth.tagline}</p>
        </div>
        {children}
      </div>
      <WidgetClear />
    </div>
  );
}
