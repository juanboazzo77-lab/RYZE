import { useState, type FormEvent } from 'react';
import { LanguagePicker } from '@/components/language-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getDictionary } from '@/i18n';
import { cn } from '@/lib/utils';
import logo from '../../../public/brand/logo.png';
import { signIn, signUp, type Account } from '../account';
import { useOnline } from '../platform/use-online';
import { pickLocale, useAppLocale, useText } from '../strings';

const WEB = 'https://www.forzaai.app';
/** Lo mínimo que pide la web. */
const MIN_PASSWORD = 8;

/** Entrar y crear la cuenta, con el mismo diseño que la web (`src/app/(auth)`). */
export function Login({ onSignedIn, notice, email: fixedEmail, onCancel }: {
  onSignedIn: (account: Account) => void;
  notice?: string;
  /** Al renovar una sesión vencida, el email ya está definido. */
  email?: string;
  onCancel?: () => void;
}) {
  const online = useOnline();
  const s = useText();
  const locale = useAppLocale();
  const t = getDictionary(locale);
  const [registering, setRegistering] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState(fixedEmail ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (registering && password.length < MIN_PASSWORD) {
      setError(t.auth.passwordTooShort);
      return;
    }
    setBusy(true);
    if (registering) {
      const res = await signUp(name, email, password);
      setBusy(false);
      if (!res.ok) setError(res.reason === 'connection' ? s.cannotConnect : res.message ?? s.onlineFailed);
      else if (res.account) onSignedIn(res.account);
      else {
        // Falta tocar el enlace del mail: queda la pantalla de entrar, con el email ya puesto.
        setRegistering(false);
        setPassword('');
        setMessage(t.auth.checkEmail);
      }
      return;
    }
    const res = await signIn(email, password);
    setBusy(false);
    if (res.ok) onSignedIn(res.account);
    else setError(res.reason === 'credentials' ? s.badCredentials : s.cannotConnect);
  }

  const toggle = () => {
    setRegistering((r) => !r);
    setError(null);
    setMessage(null);
    setPassword('');
  };
  const [before, middle, after] = t.auth.legalNotice.split(/\{terms\}|\{privacy\}/);
  // Estas páginas se abren en el navegador del teléfono.
  const external = (href: string, label: string, className: string) => (
    <a href={`${WEB}${href}`} target="_blank" rel="noreferrer" className={className}>{label}</a>
  );
  const shownMessage = message ?? notice;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-background px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-[calc(4rem+env(safe-area-inset-top))]">
      <LanguagePicker
        value={locale}
        label={t.settings.language}
        onChange={(next) => {
          // Los avisos en pantalla estaban en el idioma anterior.
          setError(null);
          setMessage(null);
          pickLocale(next);
        }}
        className="absolute right-4 top-[calc(0.75rem+env(safe-area-inset-top))]"
      />
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="inline-flex items-center gap-2 text-2xl font-bold tracking-tight">
            <span className="grid size-12 place-items-center rounded-xl border bg-white p-1.5 shadow-sm">
              <img src={logo} alt="" width={36} height={36} />
            </span>
            {t.common.appName}
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">{t.auth.tagline}</p>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-4 rounded-xl border bg-card p-6 shadow-sm">
          {registering ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="name">{t.auth.name}</Label>
              <Input id="name" type="text" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className="text-base" />
            </div>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">{t.auth.email}</Label>
            {/* La letra de 16 px evita que el iPhone agrande la pantalla al tocar el campo. */}
            <Input id="email" type="email" autoComplete="email" autoCapitalize="none" required value={email} readOnly={Boolean(fixedEmail)} onChange={(e) => setEmail(e.target.value)} className={cn('text-base', fixedEmail && 'text-muted-foreground')} />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="password">{t.auth.password}</Label>
              {registering ? null : external('/forgot-password', t.auth.forgotPassword, 'relative text-xs text-muted-foreground after:absolute after:-inset-2')}
            </div>
            <Input id="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} required value={password} onChange={(e) => setPassword(e.target.value)} className="text-base" />
          </div>

          {error ? (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
          ) : shownMessage ? (
            <p role="status" className="rounded-md bg-accent px-3 py-2 text-sm text-accent-foreground">{shownMessage}</p>
          ) : null}
          {!online ? <p className="text-sm text-warning">{s.loginNeedsSignal}</p> : null}

          <Button type="submit" size="lg" className="w-full" disabled={busy || !online}>
            {busy ? (registering ? t.auth.creatingAccount : t.auth.signingIn) : registering ? t.auth.signUp : t.auth.signIn}
          </Button>
          {onCancel ? <Button type="button" variant="outline" className="w-full" onClick={onCancel}>{s.stayOffline}</Button> : null}

          {registering ? (
            <p className="text-center text-xs text-muted-foreground">
              {before}
              {external('/terms', t.auth.termsLink, 'underline')}
              {middle}
              {external('/privacy', t.auth.privacyLink, 'underline')}
              {after}
            </p>
          ) : null}
          {fixedEmail ? null : (
            <p className="text-center text-sm text-muted-foreground">
              {registering ? t.auth.haveAccount : t.auth.noAccount}{' '}
              <button type="button" onClick={toggle} className="py-1 font-medium text-foreground">
                {registering ? t.auth.signIn : t.auth.signUp}
              </button>
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
