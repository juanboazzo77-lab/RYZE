import { ChevronDown, Globe } from 'lucide-react';
import { LOCALE_NAMES, LOCALES, type Locale } from '@/i18n/config';
import { cn } from '@/lib/utils';

/** Selector de idioma de las pantallas de entrar. Cada idioma va con su propio nombre, para encontrarlo sin entender el actual. */
export function LanguagePicker({ value, label, onChange, className }: {
  value: Locale;
  label: string;
  onChange: (locale: Locale) => void;
  className?: string;
}) {
  return (
    <div className={cn('inline-flex items-center rounded-full border bg-card shadow-sm', className)}>
      <Globe className="pointer-events-none absolute left-3 size-4 text-muted-foreground" aria-hidden />
      {/* La letra de 16 px evita que el iPhone agrande la pantalla al tocarlo. */}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as Locale)}
        className="h-10 appearance-none rounded-full bg-transparent pl-9 pr-8 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {LOCALES.map((l) => (
          <option key={l} value={l}>
            {LOCALE_NAMES[l]}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted-foreground" aria-hidden />
    </div>
  );
}
