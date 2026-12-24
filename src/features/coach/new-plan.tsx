'use client';

import { useContentNames } from '@/lib/content-i18n/use-content-names';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import type { MuscleGroup } from '@prisma/client';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Ban, Check, ChevronLeft, ChevronRight, Loader2, Shuffle, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Segmented } from '@/components/form/segmented';
import { useI18n, useT } from '@/i18n/provider';
import { interpolate } from '@/i18n/interpolate';
import { cn } from '@/lib/utils';
import { guessPrimary, inferSecondary, summarizeVolume } from '@/lib/training/volume';
import { WeeklyVolume } from '@/features/training/weekly-volume';
import { widenReps, type PlanDraft, type NutritionDraft } from './plan-schema';
import { GeneratingView } from './generating-view';
import { trackFunnel } from '@/features/ads/meta';
import { FirstPlanOffer } from '@/features/plan-offer/plan-offer';
import type { PlanOffer } from '@/features/plan-offer/offer';
import { clearPlanBuilding, PLAN_BUILD_SLOW_MS, planBuildingSince } from './plan-building';
import { DAY_OPTIONS, stylesForDays, type PlanStyle } from './plan-styles';
import {
  acceptGeneratedPlan,
  discardGeneratedPlan,
  generatePlan,
  latestPlanDraftAction,
  resolveExerciseMuscles,
} from './actions';

interface Draft {
  generationId: string;
  plan: PlanDraft;
  nutrition: NutritionDraft | null;
}

export function NewPlanFlow({
  initialDraft,
  usage,
  autoGenerate = false,
  defaultDays = null,
  sportName = null,
  paywall = null,
}: {
  initialDraft: Draft | null;
  usage: { used: number; limit: number };
  /** Viene de guardar el perfil de coach: generá apenas se monta, sin que el
   * usuario tenga que tocar nada. No pisa ningún plan activo por sí sola. */
  autoGenerate?: boolean;
  /** Días por semana del perfil: se marcan en la lista como sugerencia. */
  defaultDays?: number | null;
  /** Su deporte, si cargó uno: se pregunta si quiere algún día específico para él. */
  sportName?: string | null;
  /** Sólo si todavía no tiene ninguna rutina y no paga: el cartel de planes al aceptar la primera. */
  paywall?: { userId: string; offer: PlanOffer } | null;
}) {
  const t = useT();
  const tp = t.coach.plan;
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(initialDraft);
  const [brief, setBrief] = useState('');
  const [pending, start] = useTransition();
  const [used, setUsed] = useState(usage.used);
  const [refining, setRefining] = useState(false);
  const [genDays, setGenDays] = useState<number | null>(null);
  const [genFailed, setGenFailed] = useState<string | null>(null);
  const atLimit = used >= usage.limit;
  const [offering, setOffering] = useState<{ userId: string; offer: PlanOffer } | null>(null);
  const chosen = useRef<{ brief?: string; days?: number; style?: PlanStyle; sportDays?: number }>({});

  function generate(opts?: { brief?: string; days?: number; style?: PlanStyle; sportDays?: number }) {
    if (pending || atLimit) return;
    setGenDays(opts?.days ?? null);
    setGenFailed(null);
    chosen.current = opts ?? {};
    const knownDraftId = draft?.generationId ?? null;
    const startedAt = Date.now();
    trackFunnel('plan_generacion_iniciada');
    start(async () => {
      let res: Awaited<ReturnType<typeof generatePlan>> | null = null;
      try {
        res = await generatePlan({
          brief: (opts?.brief ?? brief).trim(),
          days: opts?.days,
          style: opts?.style,
          sportDays: opts?.sportDays,
        });
      } catch {
        // Se cortó la conexión (por ejemplo, salió de la app mientras esperaba): el servidor sigue armándola.
        res = null;
      }
      if (res === null || res.connection) {
        const recovered = await waitForDraft(knownDraftId);
        if (recovered) {
          setDraft(recovered);
          setUsed((n) => n + 1);
        } else {
          setGenFailed(tp.lostConnection);
          toast.error(tp.lostConnection);
        }
      } else if (res.ok && res.data) {
        trackFunnel('plan_generacion_terminada', { segundos_que_tardo: Math.round((Date.now() - startedAt) / 1000) });
        trackFunnel('plan_mostrado');
        setDraft(res.data);
        setUsed((n) => n + 1);
      } else {
        // Queda a la vista el motivo real (límite, crédito, formato) y no sólo un aviso genérico.
        setGenFailed(res.error || t.coach.error);
        toast.error(res.error || t.coach.error);
      }
    });
  }

  /** Espera a que aparezca el borrador nuevo (hasta ~2 minutos) y lo devuelve; null si no llegó. */
  async function waitForDraft(knownId: string | null): Promise<Draft | null> {
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 4000));
      try {
        const res = await latestPlanDraftAction();
        const found = res.ok ? res.data : null;
        if (found && found.generationId !== knownId) return found;
      } catch {
        /* sin señal todavía: se vuelve a probar */
      }
    }
    return null;
  }

  useEffect(() => {
    // La primera rutina se está armando desde el alta: se espera esa en vez de pedir otra.
    const since = planBuildingSince();
    if (since) {
      if (initialDraft) {
        trackFunnel('plan_mostrado');
        return;
      }
      if (Date.now() - since < PLAN_BUILD_SLOW_MS) {
        start(async () => {
          const found = await waitForDraft(null);
          if (found) {
            trackFunnel('plan_generacion_terminada', { segundos_que_tardo: Math.round((Date.now() - since) / 1000) });
            setDraft(found);
            setUsed((n) => n + 1);
            trackFunnel('plan_mostrado');
          } else {
            setGenFailed(tp.lostConnection);
          }
        });
        return;
      }
      clearPlanBuilding();
    }
    if (autoGenerate && !initialDraft && !atLimit) generate();
    // Sólo al montar: es un disparo único desde ?auto=1, no un efecto reactivo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function replaceMarked(excluded: string[]) {
    if (pending || !draft) return;
    const old = draft.generationId;
    start(async () => {
      // Descartar el borrador anterior le devuelve el cupo; el nuevo lo vuelve a usar.
      await discardGeneratedPlan({ generationId: old });
      const last = chosen.current;
      const res = await generatePlan({
        brief: (last.brief ?? '').trim(),
        // Sin elección en memoria (se volvió a abrir la pantalla): los mismos días que tiene el borrador.
        days: last.days ?? draft.plan.days.length,
        style: last.style,
        sportDays: last.sportDays,
        excluded,
      });
      if (res.ok && res.data) {
        setDraft(res.data);
      } else {
        setDraft(null);
        setBrief('');
        setRefining(true);
        setUsed((n) => Math.max(0, n - 1));
        toast.error(res.error || t.coach.error);
      }
    });
  }

  const offerDialog = offering ? (
    <FirstPlanOffer
      userId={offering.userId}
      offer={offering.offer}
      onDismiss={() => {
        setOffering(null);
        router.push('/training');
      }}
      onPlans={() => setOffering(null)}
    />
  ) : null;

  if (!draft) {
    return (
      <PlanWizard
        defaultDays={defaultDays}
        sportName={sportName}
        refining={refining}
        pending={pending}
        atLimit={atLimit}
        used={used}
        limit={usage.limit}
        generatingDays={genDays}
        failed={genFailed}
        onGenerate={generate}
      />
    );
  }

  return (
    <>
    {offerDialog}
    <DraftReview
      draft={draft}
      pending={pending}
      onDiscard={() =>
        start(async () => {
          await discardGeneratedPlan({ generationId: draft.generationId });
          clearPlanBuilding();
          toast.message(tp.discarded);
          setDraft(null);
          setBrief('');
          setRefining(true);
          setUsed((n) => Math.max(0, n - 1));
        })
      }
      onReplace={replaceMarked}
      onAccept={(name, applyNutrition, skip, swap) =>
        start(async () => {
          const res = await acceptGeneratedPlan({
            generationId: draft.generationId,
            overrides: { name, applyNutrition, skip, swap },
          });
          if (res.ok) {
            toast.success(tp.accepted);
            clearPlanBuilding();
            if (paywall) setOffering(paywall);
            else router.push('/training');
          } else {
            toast.error(res.error || t.coach.error);
          }
        })
      }
    />
    </>
  );
}

function PlanWizard({
  defaultDays,
  sportName,
  refining,
  pending,
  atLimit,
  used,
  limit,
  generatingDays,
  failed,
  onGenerate,
}: {
  defaultDays: number | null;
  sportName: string | null;
  refining: boolean;
  pending: boolean;
  atLimit: boolean;
  used: number;
  limit: number;
  generatingDays: number | null;
  failed: string | null;
  onGenerate: (opts: { brief?: string; days?: number; style?: PlanStyle; sportDays?: number }) => void;
}) {
  const t = useT();
  const tp = t.coach.plan;
  const [days, setDays] = useState<number | null>(null);
  const [extra, setExtra] = useState('');
  const [sportDays, setSportDays] = useState<string | null>(null);

  if (pending) return <GeneratingView days={generatingDays ?? days ?? defaultDays} />;

  const usageLine = (
    <p className="text-xs text-muted-foreground tabular-nums">
      {interpolate(limit === 1 ? tp.usageOne : tp.usage, { used, limit })}
    </p>
  );
  const notice = (
    <>
      {failed ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {failed}
        </p>
      ) : null}
      {atLimit ? <p className="text-sm text-warning">{tp.limitReached}</p> : null}
    </>
  );

  if (days === null) {
    return (
      <div className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">{tp.daysTitle}</h2>
          <p className="text-sm text-muted-foreground">{refining ? tp.refineIntro : tp.daysHint}</p>
        </div>
        {notice}
        <ul className="space-y-2">
          {DAY_OPTIONS.map((n) => (
            <li key={n}>
              <button
                type="button"
                disabled={atLimit}
                onClick={() => setDays(n)}
                className={cn(
                  'flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left text-base font-medium transition-colors active:bg-secondary disabled:opacity-50',
                  defaultDays === n && 'border-primary/60 bg-primary/5',
                )}
              >
                <span>{n === 1 ? tp.dayOne : interpolate(tp.dayMany, { n })}</span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </button>
            </li>
          ))}
        </ul>
        {usageLine}
      </div>
    );
  }

  const options = stylesForDays(days);
  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => setDays(null)}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" />
        {tp.changeDays}
      </button>
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">
          {tp.styleTitle}{' '}
          <span className="text-sm font-normal text-muted-foreground">
            · {days === 1 ? tp.dayOne : interpolate(tp.dayMany, { n: days })}
          </span>
        </h2>
        <p className="text-sm text-muted-foreground">{interpolate(tp.styleHint, { n: days })}</p>
      </div>
      {notice}
      {sportName ? (
        <div className="space-y-2 rounded-xl border p-3">
          <p className="text-sm font-medium">{interpolate(tp.sportDayTitle, { sport: sportName })}</p>
          <Segmented
            options={[0, 1, 2]
              .filter((n) => n <= days)
              .map((n) => ({
                value: String(n),
                label: n === 0 ? tp.sportDayNone : n === 1 ? tp.dayOne : interpolate(tp.dayMany, { n }),
              }))}
            value={sportDays}
            onChange={setSportDays}
          />
        </div>
      ) : null}
      <ul className="space-y-2">
        {options.map((style) => (
          <li key={style}>
            <button
              type="button"
              disabled={atLimit}
              // Evita que el primer toque sólo cierre el teclado del campo de texto
              // (en iPhone el botón se movía y el toque se perdía).
              onMouseDown={(e) => e.preventDefault()}
              onClick={() =>
                onGenerate({
                  days,
                  style,
                  brief: extra,
                  sportDays: sportName && sportDays !== null ? Math.min(Number(sportDays), days) : undefined,
                })
              }
              className="flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors active:bg-secondary disabled:opacity-50"
            >
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-base font-medium">
                  {tp.styles[style].name}
                  {style === 'coach' ? (
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                      {tp.recommended}
                    </span>
                  ) : null}
                </span>
                <span className="block text-xs text-muted-foreground">{tp.styles[style].desc}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </button>
          </li>
        ))}
      </ul>
      <div className="space-y-1.5">
        <Label htmlFor="extra">{tp.extraLabel}</Label>
        <Textarea
          id="extra"
          value={extra}
          onChange={(e) => setExtra(e.target.value)}
          placeholder={tp.briefPlaceholder}
          rows={2}
          maxLength={600}
        />
      </div>
      {usageLine}
    </div>
  );
}

function DraftReview({
  draft,
  pending,
  onAccept,
  onDiscard,
  onReplace,
}: {
  draft: Draft;
  pending: boolean;
  onAccept: (name: string, applyNutrition: boolean, skip: string[], swap: Record<string, string>) => void;
  onDiscard: () => void;
  onReplace: (excluded: string[]) => void;
}) {
  const names = useContentNames();
  const t = useT();
  const { locale } = useI18n();
  const tp = t.coach.plan;
  const [name, setName] = useState(draft.plan.name);
  const [applyNutrition, setApplyNutrition] = useState(Boolean(draft.nutrition));
  // Ejercicios que el usuario marcó como "no puedo" (clave día:ejercicio).
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const totalExercises = draft.plan.days.reduce((n, d) => n + d.exercises.length, 0);
  const allSkipped = skipped.size >= totalExercises;
  // Alternativa elegida por ejercicio (clave día:ejercicio → nombre).
  const [swaps, setSwaps] = useState<Record<string, string>>({});
  // Ejercicio con la lista de variantes abierta (clave día:ejercicio).
  const [openKey, setOpenKey] = useState<string | null>(null);

  // Grupo muscular principal de cada ejercicio (y de sus variantes) según la biblioteca.
  const [muscles, setMuscles] = useState<Record<string, MuscleGroup>>({});
  useEffect(() => {
    const names = draft.plan.days.flatMap((d) =>
      d.exercises
        .filter((e) => e.type !== 'CARDIO')
        .flatMap((e) => [e.name, ...(e.alternatives ?? [])]),
    );
    let cancelled = false;
    resolveExerciseMuscles({ names })
      .then((r) => {
        if (!cancelled && r.ok && r.data) setMuscles(r.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // sólo cuando cambia el borrador
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.generationId]);

  const volumeRows = useMemo(
    () =>
      summarizeVolume(
        draft.plan.days.flatMap((d, i) =>
          d.exercises.flatMap((e, j) => {
            const key = `${i}:${j}`;
            if (skipped.has(key)) return [];
            const name = swaps[key] ?? e.name;
            const primary = muscles[name] ?? guessPrimary(name);
            return [
              {
                primary,
                secondary: inferSecondary(name, primary),
                sets: e.sets,
                countable: e.type !== 'CARDIO',
              },
            ];
          }),
        ),
      ),
    [draft, skipped, swaps, muscles],
  );
  const skippedNames = draft.plan.days.flatMap((d, i) =>
    d.exercises.filter((_, j) => skipped.has(`${i}:${j}`)).map((e) => e.name),
  );

  function pickOption(key: string, original: string, option: string) {
    setSwaps((prev) => {
      const next = { ...prev };
      if (option === original) delete next[key];
      else next[key] = option;
      return next;
    });
  }

  function toggleSkip(key: string) {
    setSkipped((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div className="space-y-4 pb-20">
      <h2 className="text-lg font-semibold">{tp.reviewTitle}</h2>

      <div className="space-y-1.5">
        <Label htmlFor="plan-name">{tp.nameLabel}</Label>
        <Input id="plan-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
      </div>

      {draft.plan.description ? (
        <p className="text-sm text-muted-foreground">{draft.plan.description}</p>
      ) : null}

      <WeeklyVolume rows={volumeRows} />

      <p className="text-xs text-muted-foreground">{tp.cantDoHint}</p>

      <div className="space-y-3">
        {draft.plan.days.map((d, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                {names.day(d.name)}
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  {tp.weekdayShort[(d.weekday - 1) % 7]}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <ul className="divide-y text-sm">
                {d.exercises.map((e, j) => {
                  const key = `${i}:${j}`;
                  const off = skipped.has(key);
                  const chosen = swaps[key] ?? e.name;
                  const options = e.alternatives?.length ? [e.name, ...e.alternatives] : null;
                  const open = openKey === key && !off;
                  return (
                    <li key={j} className="py-2.5">
                      <div className={cn('flex items-start justify-between gap-3', off && 'opacity-50')}>
                        <span className="min-w-0">
                          <span className={cn('block', off && 'line-through')}>{names.exercise(chosen)}</span>
                          {e.note ? (
                            <span className="block text-xs text-muted-foreground">{e.note}</span>
                          ) : null}
                          {e.rationale && chosen === e.name ? (
                            <span className="block text-xs text-primary/80">{e.rationale}</span>
                          ) : null}
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                          {e.type === 'CARDIO'
                            ? [
                                e.durationMinutes ? `${e.durationMinutes} min` : null,
                                e.distanceKm ? `${e.distanceKm} km` : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')
                            : interpolate(tp.setsReps, {
                                sets: e.sets,
                                min: widenReps(e.repsMin, e.repsMax, e.type).min,
                                max: widenReps(e.repsMin, e.repsMax, e.type).max,
                                rir: e.rir,
                                rest: e.restSeconds,
                              })}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {options && !off ? (
                          <button
                            type="button"
                            aria-expanded={open}
                            disabled={pending}
                            onClick={() => setOpenKey(open ? null : key)}
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                              open || chosen !== e.name
                                ? 'border-primary/60 bg-primary/10 text-primary'
                                : 'text-muted-foreground hover:border-primary/60 hover:text-primary',
                            )}
                          >
                            <Shuffle className="size-3" />
                            {tp.variant}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          aria-pressed={off}
                          disabled={pending}
                          onClick={() => toggleSkip(key)}
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                            off
                              ? 'border-destructive/60 bg-destructive/10 text-destructive'
                              : 'text-muted-foreground hover:border-destructive/60 hover:text-destructive',
                          )}
                        >
                          <Ban className="size-3" />
                          {off ? tp.canDo : tp.cantDo}
                        </button>
                      </div>
                      {open && options ? (
                        <ul className="mt-2 space-y-0.5 rounded-lg border bg-secondary/40 p-1.5">
                          <li className="px-2 pb-0.5 text-[11px] text-muted-foreground">{tp.options}</li>
                          {options.map((opt) => (
                            <li key={opt}>
                              <button
                                type="button"
                                aria-pressed={opt === chosen}
                                onClick={() => {
                                  pickOption(key, e.name, opt);
                                  setOpenKey(null);
                                }}
                                className={cn(
                                  'flex w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left text-sm',
                                  opt === chosen
                                    ? 'bg-primary/15 font-medium text-primary'
                                    : 'hover:bg-secondary',
                                )}
                              >
                                <span>{names.exercise(opt)}</span>
                                {opt === chosen ? <Check className="size-4 shrink-0" /> : null}
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>

      {draft.plan.weeklyNote ? (
        <p className="rounded-lg bg-secondary/60 p-3 text-sm text-muted-foreground">
          {draft.plan.weeklyNote}
        </p>
      ) : null}

      {draft.nutrition ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{tp.nutritionSuggested}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
              <span className="font-semibold">{draft.nutrition.kcal} kcal</span>
              <span>P {draft.nutrition.proteinG} g</span>
              <span>C {draft.nutrition.carbsG} g</span>
              <span>G {draft.nutrition.fatG} g</span>
            </div>
            {draft.nutrition.trainingDays && draft.nutrition.stepsPerDay ? (
              <p className="text-xs font-medium">
                {interpolate(draft.nutrition.sportSessions ? tp.nutritionBasisSport : tp.nutritionBasis, {
                  days:
                    draft.nutrition.trainingDays === 1
                      ? tp.dayOne
                      : interpolate(tp.dayMany, { n: draft.nutrition.trainingDays }),
                  steps: new Intl.NumberFormat(locale).format(draft.nutrition.stepsPerDay),
                })}
              </p>
            ) : null}
            {draft.nutrition.rationale ? (
              <p className="text-xs text-muted-foreground">{draft.nutrition.rationale}</p>
            ) : null}
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={applyNutrition} onCheckedChange={setApplyNutrition} />
              {tp.applyNutrition}
            </label>
          </CardContent>
        </Card>
      ) : null}

      {skipped.size > 0 ? (
        <Card>
          <CardContent className="space-y-2 py-4">
            <p className="text-sm font-medium">{interpolate(tp.skippedCount, { n: skipped.size })}</p>
            <p className="text-xs text-muted-foreground">{tp.replaceHint}</p>
            <Button
              variant="outline"
              className="w-full"
              disabled={pending}
              onClick={() => onReplace(skippedNames)}
            >
              {pending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  {tp.replacing}
                </>
              ) : (
                <>
                  <Sparkles className="size-4" />
                  {tp.replace}
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <p className="text-[11px] text-muted-foreground">{t.coach.disclaimer}</p>

      <div className="flex gap-2">
        <Button variant="ghost" className="text-destructive" disabled={pending} onClick={onDiscard}>
          {tp.discard}
        </Button>
        <Button
          className="flex-1"
          disabled={pending || allSkipped || name.trim().length < 3}
          onClick={() => onAccept(name.trim(), applyNutrition, [...skipped], swaps)}
        >
          {pending ? tp.accepting : tp.accept}
        </Button>
      </div>
    </div>
  );
}
