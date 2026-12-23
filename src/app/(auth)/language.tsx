'use client';

import { useRouter } from 'next/navigation';
import { LanguagePicker } from '@/components/language-picker';
import { LOCALE_COOKIE, LOCALE_PICK_COOKIE, type Locale } from '@/i18n/config';
import { useI18n } from '@/i18n/provider';

export function AuthLanguage({ className }: { className?: string }) {
  const { locale, t } = useI18n();
  const router = useRouter();

  function choose(next: Locale) {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    // Al entrar, lo elegido pasa también a la cuenta.
    document.cookie = `${LOCALE_PICK_COOKIE}=${next}; path=/; max-age=3600; samesite=lax`;
    // Sin recargar la página: lo ya escrito en el formulario no se pierde.
    router.refresh();
  }

  return <LanguagePicker value={locale} label={t.settings.language} onChange={choose} className={className} />;
}
