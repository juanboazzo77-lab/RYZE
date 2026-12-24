import { ContentName } from '@/lib/content-i18n/content-name';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { AlertTriangle, Check, CloudOff, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { getDictionary } from '@/i18n';
import { normalizeLocale } from '@/i18n/config';
import { interpolate } from '@/i18n/interpolate';
import { I18nProvider } from '@/i18n/provider';
import { OnboardingWizard } from '@/features/onboarding/wizard';
import { markPlanBuilding } from '@/features/coach/plan-building';
import { trackFunnel } from '@/features/ads/meta';
import { bridgeAvailable, WidgetBridge } from '@/features/widgets/native';
import { WidgetSync } from '@/features/widgets/widget-sync';
import { parseLink, type AppLink } from '@/lib/app-routes';
import { localTodayISO } from '@/lib/date';
import { PREFS_OP, readAppData, reducers } from '@/lib/sync/data';
import { uuid } from '@/lib/sync/engine';
import { FOOD_ADD_OP, FOOD_DELETE_OP, FOOD_UPDATE_OP, MEAL_SAVE_OP } from '@/lib/sync/nutrition';
import { newFreeDraft } from '@/lib/sync/library';
import { ACTIVITY_DELETE_OP, ACTIVITY_LOG_OP, WEIGHT_DELETE_OP } from '@/lib/sync/progress';
import { RevenueCatInit } from '@/features/billing/revenuecat-init';
import { MetaRegistration } from '@/features/ads/meta-init';
import { DeviceReminders, cancelDeviceReminders } from '@/features/notifications/device-reminders';
import { NativePush } from '@/features/notifications/native-push';
import { cancelWeighInReminders, WEIGHT_LOGGED_EVENT, WeighInReminder } from '@/features/notifications/weigh-in-reminder';
import { completedWorkoutSchema, finishDraft, newDraft, WORKOUT_OP, type CompletedWorkout } from '@/lib/sync/workout';
import { accessTokenFor, signOut, type Account } from '../account';
import { exerciseLibrary, setExerciseLibrary } from '../online/exercise-library';
import { setWeighedToday } from '../online/weigh-in-actions';
import { setCurrentLink } from '../online/next-navigation';
import { setRpcSession, setUploadPending } from '../online/rpc';
import { findPage, SECTIONS } from '../pages';
import { CoachPage } from '../pages/coach';
import { Shell, type Tab } from '../shell';
import { APP_TEXT, currentAppLocale, deviceLocale, setAppLocale, takePickedLocale, type AppText } from '../strings';
import { useDraft } from '../use-draft';
import { useShortcuts, type Shortcut } from '../use-shortcuts';
import { useSync, type SyncStatus } from '../use-sync';
import { Button, Card, Screen } from '../ui';
import { Login } from './Login';
import { History } from './History';
import { forgetHomeExtras } from '../use-home-extras';
import { Home } from './Home';
import { Nutrition } from './Nutrition';
import { Progress } from './Progress';
import { Ready, Session, Summary } from './Session';
import { Settings } from './Settings';
import { Train } from './Train';

function rejectedReason(s: AppText, reason: string): string {
  const reasons: Record<string, string> = {
    INVALID: s.rejectedInvalid,
    FUTURE_DATE: s.rejectedFuture,
    UNKNOWN_EXERCISE: s.rejectedExercise,
    CONFLICT: s.rejectedConflict,
  };
  return reasons[reason] ?? s.rejectedOther;
}

/** Qué era lo que no se pudo subir, para que la persona lo pueda reconocer. */
function opLabel(s: AppText, type: string, payload: unknown): string {
  const labels: Record<string, string> = {
    [WORKOUT_OP]: s.opWorkout,
    'weight.log': s.opWeight,
    [WEIGHT_DELETE_OP]: s.opWeightDelete,
    [FOOD_ADD_OP]: s.opFoodAdd,
    [FOOD_UPDATE_OP]: s.opFoodUpdate,
    [FOOD_DELETE_OP]: s.opFoodDelete,
    [MEAL_SAVE_OP]: s.opMealSave,
    [ACTIVITY_LOG_OP]: s.opSteps,
    [ACTIVITY_DELETE_OP]: s.opStepsDelete,
    [PREFS_OP]: s.opSettings,
  };
  const template = labels[type];
  if (!template) return '';
  const p = payload as { name?: string; date?: string; weightKg?: number; items?: Array<{ name?: string }> };
  return interpolate(template, {
    name: p.name ?? '',
    date: p.date ?? '?',
    kg: p.weightKg ?? '?',
    names: p.items?.map((i) => i.name).filter(Boolean).join(', ') ?? '',
  });
}

function syncText(s: AppText, status: SyncStatus, pending: number): string {
  if (status === 'syncing') return pending > 0 ? s.uploading : s.syncing;
  if (status === 'auth') return s.sessionExpired;
  if (pending > 0) return pending === 1 ? s.pendingOne : interpolate(s.pendingMany, { n: pending });
  if (status === 'offline') return s.offlineViewing;
  return s.allUploaded;
}

async function clearWidgets() {
  if (bridgeAvailable()) await WidgetBridge.clear().catch(() => undefined);
}

export function Main({ account, onSignedOut }: { account: Account; onSignedOut: () => void }) {
  const { engine, state, loaded, loadError, retryLoad, status, syncNow } = useSync(account);
  const drafts = useDraft(account.userId);
  const [tab, setTab] = useState<Tab>('home');
  /** El día elegido, antes de arrancar. */
  const [readyDayId, setReadyDayId] = useState<string | null>(null);
  const [sessionOpen, setSessionOpen] = useState(false);
  const [finished, setFinished] = useState<CompletedWorkout | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  /** Cambia al tocar la barra de abajo: Progreso vuelve a su pantalla principal. */
  const [progressVisit, setProgressVisit] = useState(0);
  /** El nivel del inicio lleva directo a Logros. */
  const [progressSection, setProgressSection] = useState<'achievements' | null>(null);
  const [settings, setSettings] = useState(false);
  /** Las pantallas internas abiertas encima de la sección; la última es la que se ve. */
  const [pages, setPages] = useState<AppLink[]>([]);
  /** El día de comidas pedido por un enlace (desde el historial o el calendario). */
  const [nutritionDay, setNutritionDay] = useState<{ date: string | null; visit: number }>({ date: null, visit: 0 });
  const [renewing, setRenewing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** Lo que pidió un control del teléfono (escanear, foto o peso), hasta que la pantalla lo usa. */
  const [launch, setLaunch] = useState<Shortcut | null>(null);
  const clearLaunch = useCallback(() => setLaunch(null), []);

  const data = loaded ? readAppData(engine.view(reducers)) : null;
  // El aviso de la mañana también mira lo anotado sin señal.
  setWeighedToday(Boolean(data && data.weights[0]?.date === localTodayISO(data.profile.timezone)));
  // El buscador de ejercicios (compartido con la web) busca en lo guardado.
  setExerciseLibrary(data?.training?.library ?? []);
  // El idioma de la cuenta; antes de saberlo (o sin haber terminado el alta, que es donde se guarda), el del teléfono.
  const onboarded = Boolean(data && !data.profile.needsOnboarding);
  const accountLocale = data?.profile.locale;
  const locale = data && onboarded ? normalizeLocale(data.profile.locale.toLowerCase()) : deviceLocale();
  const s = APP_TEXT[locale];
  const t = getDictionary(locale);
  useEffect(() => {
    if (data) setAppLocale(locale);
    document.documentElement.lang = locale;
  }, [data, locale]);

  // Lo elegido en la pantalla de entrar pasa a la cuenta. En una cuenta nueva lo guarda el propio alta.
  useEffect(() => {
    if (!onboarded || renewing) return;
    const picked = takePickedLocale()?.toUpperCase();
    if (picked && picked !== accountLocale) {
      void engine
        .enqueue(PREFS_OP, { locale: picked })
        .then(() => syncNow())
        .catch(() => undefined);
    }
  }, [onboarded, renewing, accountLocale, engine, syncNow]);

  /** Va a una sección de abajo (o a los ajustes), cerrando lo que hubiera encima. */
  const goTo = useCallback((next: Tab | 'settings') => {
    setPages([]);
    setNutritionDay((d) => ({ date: null, visit: d.visit }));
    setHistoryOpen(false);
    setSettings(next === 'settings');
    if (next === 'settings') setLeaving(false);
    else {
      setProgressVisit((n) => n + 1);
      setProgressSection(null);
      setTab(next);
    }
    window.scrollTo(0, 0);
  }, []);

  /** Abre la dirección de la web que pidió una pantalla. `replace`: sin poder volver a la anterior. */
  const openLink = useCallback(
    (href: string, replace: boolean) => {
      const link = parseLink(href);
      // Términos, privacidad y ayuda se leen en el navegador del teléfono.
      if (link && ['/terms', '/privacy', '/support'].includes(link.path)) {
        window.open(`https://www.forzaai.app${link.path}`, '_blank', 'noreferrer');
        return;
      }
      const section = link ? SECTIONS[link.path] : undefined;
      if (section) {
        goTo(section);
        const date = link!.query.date;
        if (section === 'nutrition' && date) setNutritionDay((d) => ({ date, visit: d.visit + 1 }));
      } else if (link?.path === '/progress/achievements') {
        goTo('progress');
        setProgressSection('achievements');
      } else if (link?.path === '/training/history') {
        goTo('train');
        setHistoryOpen(true);
      } else if (link && findPage(link)) {
        // Pasar de mes o de día es la misma pantalla: no se apila.
        setPages((open) => [...(replace || open[open.length - 1]?.path === link.path ? open.slice(0, -1) : open), link]);
        window.scrollTo(0, 0);
      } else {
        toast.message(APP_TEXT[currentAppLocale()].stillOnWeb);
      }
    },
    [goTo],
  );

  // Lo que necesita internet habla con el servidor con la sesión de esta cuenta, y avisa cuando cambió algo allá.
  useEffect(() => {
    setRpcSession(() => accessTokenFor(account.userId));
    setUploadPending(() => syncNow());
    const refresh = () => void syncNow();
    window.addEventListener('forza:server-changed', refresh);
    return () => {
      setRpcSession(null);
      setUploadPending(null);
      window.removeEventListener('forza:server-changed', refresh);
    };
  }, [account.userId, syncNow]);

  // Los enlaces y la navegación de las pantallas compartidas con la web.
  useEffect(() => {
    const onLink = (e: Event) => openLink((e as CustomEvent<string>).detail, false);
    const onReplace = (e: Event) => openLink((e as CustomEvent<string>).detail, true);
    const onBack = () => setPages((open) => open.slice(0, -1));
    window.addEventListener('forza:link', onLink);
    window.addEventListener('forza:replace', onReplace);
    window.addEventListener('forza:back', onBack);
    return () => {
      window.removeEventListener('forza:link', onLink);
      window.removeEventListener('forza:replace', onReplace);
      window.removeEventListener('forza:back', onBack);
    };
  }, [openLink]);

  // Los controles del Centro de control y de la pantalla de bloqueo (iOS 18) abren la app directo en escanear, foto o peso.
  useShortcuts(Boolean(data) && !sessionOpen && !finished && !renewing && !leaving, (shortcut) => {
    goTo(shortcut === 'weight' ? 'progress' : 'nutrition');
    // La pantalla de comidas arranca de nuevo, en el día de hoy.
    if (shortcut !== 'weight') setNutritionDay((d) => ({ date: null, visit: d.visit + 1 }));
    setLaunch(shortcut);
  });

  // Si la app se cerró justo después de terminar, el entrenamiento ya está en la cola: el borrador sobra.
  const workoutQueued = drafts.draft
    ? [...state.outbox, ...state.rejected].some((o) => o.type === WORKOUT_OP && (o.payload as { workoutId?: string }).workoutId === drafts.draft!.workoutId)
    : false;
  const clearDraft = drafts.clear;
  useEffect(() => {
    if (workoutQueued) void clearDraft().catch(() => undefined);
  }, [workoutQueued, clearDraft]);

  /** Todo lo de adentro usa los textos de la web en el idioma elegido. */
  const translated = (children: ReactNode) => (
    <I18nProvider locale={locale} t={t}>
      {/* Los avisos del teléfono son los mismos de la app actual: se programan según el plan y los ajustes. */}
      <DeviceReminders />
      <WeighInReminder />
      <NativePush />
      {/* Los widgets del iPhone se actualizan cuando hay señal; sin señal quedan como estaban. */}
      <WidgetSync />
      {/* Las compras son las de Apple y Google (RevenueCat), como en la app actual. */}
      <RevenueCatInit userId={account.userId} />
      {/* Medición de anuncios (Meta): avisa el registro de una cuenta nueva, una sola vez. */}
      {account.createdAt ? <MetaRegistration userId={account.userId} accountCreatedAt={account.createdAt} /> : null}
      {children}
    </I18nProvider>
  );

  // Terminó el alta: se bajan los datos ya completos y se abre la pantalla que corresponde.
  useEffect(() => {
    const onDone = (e: Event) => {
      const next = (e as CustomEvent<string>).detail;
      // La primera rutina se está armando en el servidor: el inicio la espera.
      if (next.includes('plan=building') && markPlanBuilding()) trackFunnel('plan_generacion_iniciada');
      void syncNow().then(() => openLink(next, true));
    };
    window.addEventListener('forza:onboarding-done', onDone);
    return () => window.removeEventListener('forza:onboarding-done', onDone);
  }, [syncNow, openLink]);

  // La cuenta ya no existe en el servidor: acá no queda nada para subir ni para guardar.
  const clearDraftForGood = drafts.clear;
  useEffect(() => {
    const onDeleted = () => {
      void (async () => {
        await engine.clear({ discardPending: true });
        await clearDraftForGood().catch(() => undefined);
        await cancelDeviceReminders().catch(() => undefined);
        await cancelWeighInReminders().catch(() => undefined);
        forgetHomeExtras(account.userId);
        await clearWidgets();
        await signOut();
        toast.success(APP_TEXT[currentAppLocale()].accountDeleted);
        onSignedOut();
      })();
    };
    window.addEventListener('forza:account-deleted', onDeleted);
    return () => window.removeEventListener('forza:account-deleted', onDeleted);
  }, [engine, clearDraftForGood, onSignedOut, account.userId]);

  if (renewing) {
    return (
      <Login
        email={account.email}
        notice={s.loginExpired}
        onCancel={() => setRenewing(false)}
        onSignedIn={() => {
          setRenewing(false);
          void syncNow();
        }}
      />
    );
  }

  if (loadError || drafts.loadError) {
    return (
      <Screen>
        <Card className="space-y-2 border-warning text-sm">
          <p>{s.readError}</p>
          <Button
            variant="outline"
            onClick={() => {
              retryLoad();
              drafts.retryLoad();
            }}
          >
            {s.tryAgain}
          </Button>
        </Card>
      </Screen>
    );
  }
  if (!loaded || !drafts.ready) return <Screen><p className="text-sm text-muted-foreground">{s.opening}</p></Screen>;

  const pending = state.outbox.length;
  const upToDate = pending === 0 && (status === 'ok' || status === 'idle' || status === 'syncing');

  const active = drafts.draft && !workoutQueued ? drafts.draft : null;

  /** Guarda un cambio en el teléfono y trata de subirlo. */
  const change = async (type: string, payload: unknown) => {
    await engine.enqueue(type, payload);
    // Al pesarse se saca el aviso de hoy, haya o no señal.
    if (type === 'weight.log') window.setTimeout(() => window.dispatchEvent(new Event(WEIGHT_LOGGED_EVENT)), 0);
    void syncNow();
  };

  /** Con un entrenamiento abierto, "empezar" lo retoma: nunca hay dos a la vez. */
  const pickDay = (planDayId: string) => {
    if (active) setSessionOpen(true);
    else setReadyDayId(planDayId);
  };

  // Los avisos de la pantalla de alta: al terminar se bajan los datos nuevos y se va a donde diga el servidor.
  if (data?.profile.needsOnboarding) {
    return translated(
      <Screen>
        {state.rejected.length > 0 || status === 'auth' ? (
          <Card className="space-y-2 border-warning text-sm">
            <p>{s.sessionExpired}</p>
            <Button variant="outline" onClick={() => setRenewing(true)}>{s.enter}</Button>
          </Card>
        ) : null}
        <OnboardingWizard
          initial={{
            name: data.profile.name ?? '',
            unitSystem: data.profile.unitSystem,
            // Una cuenta recién creada todavía no eligió idioma: se usa el del teléfono.
            locale: deviceLocale().toUpperCase() as 'ES',
          }}
        />
        <Button variant="outline" onClick={() => void leave(true)}>{t.auth.signOut}</Button>
      </Screen>,
    );
  }

  if (finished) {
    return translated(<Summary t={t} workout={finished} pending={pending > 0} onClose={() => setFinished(null)} />);
  }

  const readyDay = data?.training?.plan?.days.find((d) => d.id === readyDayId);
  if (readyDay && !active) {
    return translated(
      <Ready
        t={t}
        day={readyDay}
        onBack={() => setReadyDayId(null)}
        onStart={() => {
          void drafts.update(() => newDraft(readyDay, uuid, new Date())).catch(() => undefined);
          setReadyDayId(null);
          setSessionOpen(true);
        }}
      />,
    );
  }

  if (sessionOpen && active) {
    return translated(
      <Session
        t={t}
        draft={active}
        history={data?.training?.history}
        library={exerciseLibrary()}
        saveError={drafts.saveError}
        update={drafts.update}
        onMinimize={() => setSessionOpen(false)}
        onDiscard={() => {
          void drafts.clear().catch(() => undefined);
          setSessionOpen(false);
        }}
        onFinish={async (effort) => {
          const workout = completedWorkoutSchema.parse(finishDraft(active, effort, new Date()));
          // Primero queda en la cola de subida; recién después se suelta el borrador.
          await engine.enqueue(WORKOUT_OP, workout);
          setSessionOpen(false);
          setFinished(workout);
          await drafts.clear().catch(() => undefined);
          void syncNow();
        }}
      />,
    );
  }

  const activeCard = active ? (
    <Card className="flex items-center justify-between gap-3 border-primary/50 bg-accent">
      <div className="min-w-0">
        <p className="truncate font-semibold"><ContentName kind="day" name={active.name} /></p>
        <p className="text-xs text-muted-foreground">
          {t.training.inProgressSince.replace('{time}', new Date(active.startedAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false }))}
        </p>
      </div>
      <Button className="shrink-0" onClick={() => setSessionOpen(true)}>{t.training.resume}</Button>
    </Card>
  ) : null;

  async function leave(discardPending: boolean) {
    if (drafts.draft && !discardPending) {
      setLeaving(true);
      return;
    }
    if (!(await engine.clear({ discardPending }))) {
      setLeaving(true);
      return;
    }
    await drafts.clear();
    await cancelDeviceReminders().catch(() => undefined);
    await cancelWeighInReminders().catch(() => undefined);
    forgetHomeExtras(account.userId);
    await clearWidgets();
    await signOut();
    onSignedOut();
  }

  /** El estado de lo que falta subir: una etiqueta chica, para que no le saque lugar a la pantalla. */
  const syncChip = (
    <div className="flex justify-end">
      <div className={`inline-flex max-w-full items-center gap-1 rounded-full border bg-card py-0.5 pl-2.5 pr-0.5 text-[11px] ${status === 'auth' ? 'border-warning' : ''}`}>
        <p className="flex min-w-0 items-center gap-1.5 text-muted-foreground" role="status">
          {status === 'auth' ? <AlertTriangle className="size-3 shrink-0 text-warning" /> : pending > 0 || status === 'offline' ? <CloudOff className="size-3 shrink-0" /> : <Check className="size-3 shrink-0 text-primary" />}
          <span className="min-w-0">{syncText(s, status, pending)}</span>
        </p>
        {status === 'auth' ? (
          <button type="button" onClick={() => setRenewing(true)} className="shrink-0 rounded-full bg-primary px-3 py-1.5 font-semibold text-primary-foreground">
            {s.enter}
          </button>
        ) : (
          // El dibujo es chico, pero el lugar para tocar no: se agranda con el margen invisible.
          <button type="button" aria-label={s.syncNow} onClick={() => void syncNow()} disabled={status === 'syncing'} className="relative grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground after:absolute after:-inset-2 disabled:opacity-50">
            <RefreshCw className={`size-3 ${status === 'syncing' ? 'animate-spin' : ''}`} />
          </button>
        )}
      </div>
    </div>
  );

  const rejected =
    state.rejected.length > 0 ? (
      <Card className="space-y-2 border-warning text-sm">
        <p className="font-semibold">{s.rejectedTitle}</p>
        {state.rejected.map((r) => (
          <div key={r.id} className="flex items-start justify-between gap-3">
            <p className="min-w-0">
              {[opLabel(s, r.type, r.payload), rejectedReason(s, r.reason)].filter(Boolean).join('. ')}
            </p>
            <Button variant="outline" className="shrink-0" onClick={() => void engine.dismissRejected(r.id)}>{s.understood}</Button>
          </div>
        ))}
      </Card>
    ) : null;

  const waiting = (
    <Card className="text-sm text-muted-foreground">
      {status === 'syncing' || status === 'idle' ? s.downloading : s.notDownloaded}
    </Card>
  );

  const link = pages[pages.length - 1] ?? null;
  const page = link ? findPage(link) : null;
  setCurrentLink(link ?? { path: Object.keys(SECTIONS).find((k) => SECTIONS[k] === (settings ? 'settings' : tab)) ?? '/dashboard', query: {} });
  const marked = page ? page.tab : settings ? 'settings' : tab;

  return translated(
    <Shell
      t={t}
      tab={marked === 'settings' ? null : marked}
      onTab={goTo}
      onSettings={() => goTo('settings')}
      onCalendar={() => openLink('/calendar', false)}
      // En el inicio y los ajustes el estado se ve siempre; en el resto, sólo cuando hay algo que saber.
      banner={
        <>
          {(!page && (settings || tab === 'home')) || !upToDate ? syncChip : null}
          {rejected}
        </>
      }
    >
      {page && link ? (
        // La clave hace que cada dirección empiece de cero.
        <page.Component key={`${link.path}?${new URLSearchParams(link.query)}`} t={t} locale={locale} data={data} link={link} params={page.params} />
      ) : settings ? (
        <Settings
          t={t}
          data={data}
          email={account.email}
          confirmingLogout={leaving}
          onPrefs={(prefs) => change(PREFS_OP, prefs)}
          onLogout={() => void leave(false)}
          onKeep={() => setLeaving(false)}
          onLogoutAnyway={() => void leave(true)}
        />
      ) : tab === 'coach' ? (
        <CoachPage t={t} locale={locale} data={data} link={{ path: '/coach', query: {} }} params={{}} />
      ) : !data ? (
        waiting
      ) : tab === 'nutrition' ? (
        <>
          {activeCard}
          <Nutrition
            key={nutritionDay.visit}
            initialDate={nutritionDay.date}
            launch={launch === 'scan' || launch === 'photo' ? launch : null}
            onLaunched={clearLaunch}
            t={t}
            data={data}
            outbox={state.outbox}
            onChange={change}
          />
        </>
      ) : tab === 'progress' ? (
        <>
          {activeCard}
          <Progress
            key={progressVisit}
            initialSection={progressSection}
            launch={launch === 'weight' ? launch : null}
            onLaunched={clearLaunch}
            t={t}
            locale={locale}
            data={data}
            outbox={state.outbox}
            onChange={change}
          />
        </>
      ) : tab === 'train' ? (
        historyOpen ? (
          <History
            t={t}
            data={data}
            pendingIds={new Set(state.outbox.filter((o) => o.type === WORKOUT_OP).map((o) => (o.payload as { workoutId: string }).workoutId))}
            onBack={() => setHistoryOpen(false)}
          />
        ) : (
          <>
            {activeCard}
            <Train
              t={t}
              data={data}
              hasActive={Boolean(active)}
              onPick={pickDay}
              onHistory={() => setHistoryOpen(true)}
              onFree={() => {
                void drafts.update((d) => d ?? newFreeDraft(t.training.freeWorkout, uuid, new Date())).catch(() => undefined);
                setSessionOpen(true);
              }}
            />
          </>
        )
      ) : (
        <>
          {activeCard}
          <Home t={t} locale={locale} data={data} userId={account.userId} draft={active} />
        </>
      )}
    </Shell>,
  );
}
