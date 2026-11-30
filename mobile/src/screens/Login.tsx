import { useState, type FormEvent } from 'react';
import { getDictionary } from '@/i18n';
import { signIn, signUp, type Account } from '../account';
import { useOnline } from '../platform/use-online';
import { deviceLocale, useText } from '../strings';
import { Button, Card, Input, Screen } from '../ui';

const WEB = 'https://www.forzaai.app';
/** Lo mínimo que pide la web. */
const MIN_PASSWORD = 8;

export function Login({ onSignedIn, notice, email: fixedEmail, onCancel }: {
  onSignedIn: (account: Account) => void;
  notice?: string;
  /** Al renovar una sesión vencida, el email ya está definido. */
  email?: string;
  onCancel?: () => void;
}) {
  const online = useOnline();
  const s = useText();
  const t = getDictionary(deviceLocale());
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
  const legal = (href: string, label: string) => (
    <a href={href} target="_blank" rel="noreferrer" className="underline">{label}</a>
  );

  return (
    <Screen>
      <Card>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">{registering ? t.auth.signUp : s.loginTitle}</h2>
          {registering ? null : <p className="text-sm text-muted-foreground">{notice ?? s.loginIntro}</p>}
          {message ? <p role="status" className="rounded-lg bg-accent px-3 py-2 text-sm text-accent-foreground">{message}</p> : null}
          {registering ? (
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              {t.auth.name}
              <Input type="text" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
          ) : null}
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {s.email}
            <Input type="email" autoComplete="email" autoCapitalize="none" required value={email} readOnly={Boolean(fixedEmail)} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {s.password}
            <Input type="password" autoComplete={registering ? 'new-password' : 'current-password'} required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error ? <p role="alert" className="text-sm text-warning">{error}</p> : null}
          {!online ? <p className="text-sm text-warning">{s.loginNeedsSignal}</p> : null}
          <Button type="submit" disabled={busy || !online}>
            {busy ? (registering ? t.auth.creatingAccount : s.entering) : registering ? t.auth.signUp : s.enter}
          </Button>
          {onCancel ? <Button variant="outline" onClick={onCancel}>{s.stayOffline}</Button> : null}
        </form>
      </Card>
      {fixedEmail ? null : (
        <p className="text-center text-sm text-muted-foreground">
          {registering ? t.auth.haveAccount : t.auth.noAccount}{' '}
          <button type="button" onClick={toggle} className="py-2 font-semibold text-foreground underline">
            {registering ? t.auth.signIn : t.auth.signUp}
          </button>
        </p>
      )}
      {registering ? (
        <p className="text-center text-xs text-muted-foreground">
          {before}
          {legal(`${WEB}/terms`, t.auth.termsLink)}
          {middle}
          {legal(`${WEB}/privacy`, t.auth.privacyLink)}
          {after}
        </p>
      ) : (
        <p className="text-center text-xs text-muted-foreground">
          {legal(`${WEB}/forgot-password`, t.auth.forgotPassword)}
        </p>
      )}
    </Screen>
  );
}
