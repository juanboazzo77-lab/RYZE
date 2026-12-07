'use client';

import { useContentNames } from '@/lib/content-i18n/use-content-names';
import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowLeft, Brain, Check, ChevronRight, Dumbbell, History, HeartPulse, Loader2, MessageCircle, Pencil, Plus, Salad, Send, Sparkles, TrendingUp, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import { DecimalInput } from '@/components/form/decimal-input';
import { useI18n, useT } from '@/i18n/provider';
import { interpolate } from '@/i18n/interpolate';
import { cn } from '@/lib/utils';
import type { CoachMessage } from './queries';
import { COACH_TOPICS, groupByDay, type CoachHistoryItem, type CoachTopic, type DayLabel } from './topics';
import {
  addCoachExerciseToPlan,
  addCoachFoodToToday,
  applyCoachEdit,
  archiveCoachConversation,
  loadCoachConversation,
  reopenCoachConversation,
  sendCoachMessage,
  setCoachAutoApply,
  undoCoachEdit,
} from './actions';
import type { CoachEdit, CoachExercise, CoachFood, CoachUndo } from './reply-schema';

const MEALS = ['BREAKFAST', 'LUNCH', 'MERIENDA', 'DINNER', 'SNACK'] as const;
type Meal = (typeof MEALS)[number];

/** Comida sugerida según la hora de este momento. */
function mealForNow(): Meal {
  const h = new Date().getHours();
  return h < 11 ? 'BREAKFAST' : h < 15 ? 'LUNCH' : h < 19 ? 'MERIENDA' : 'DINNER';
}

type PlanDayOption = { id: string; name: string };

/** Debajo de la respuesta: pregunta si quiere sumar el ejercicio a un día de su rutina. */
function ExerciseSuggestion({
  exercise,
  planDays,
  onClose,
}: {
  exercise: CoachExercise;
  planDays: PlanDayOption[];
  onClose: () => void;
}) {
  const names = useContentNames();
  const t = useT();
  const tc = t.coach;
  const cardio = exercise.type === 'CARDIO';
  const [dayId, setDayId] = useState(planDays[0]?.id ?? '');
  const [sets, setSets] = useState<number>(exercise.sets);
  const [repsMin, setRepsMin] = useState<number>(exercise.repsMin);
  const [repsMax, setRepsMax] = useState<number>(exercise.repsMax);
  const [pending, start] = useTransition();
  const [added, setAdded] = useState(false);

  function add() {
    if (!dayId) return;
    start(async () => {
      const res = await addCoachExerciseToPlan({
        name: exercise.name,
        type: exercise.type,
        sets: Math.max(1, Math.round(sets || 1)),
        repsMin: Math.max(1, Math.round(repsMin || 1)),
        repsMax: Math.max(1, Math.round(repsMax || 1)),
        planDayId: dayId,
      });
      if (res.ok) {
        setAdded(true);
        toast.success(tc.exerciseAdded);
      } else toast.error(res.error === 'ALREADY' ? tc.exerciseAlready : tc.error);
    });
  }

  if (added) {
    return (
      <p className="flex items-center gap-1.5 pl-1 text-xs text-success">
        <Check className="size-3.5" />
        {tc.exerciseAdded}
      </p>
    );
  }

  if (planDays.length === 0) {
    return (
      <div className="max-w-[85%] space-y-2 rounded-2xl border bg-card p-3 text-sm">
        <p className="text-xs text-muted-foreground">{tc.exerciseNoPlan}</p>
        <div className="flex gap-2">
          <Button asChild size="sm">
            <Link href="/coach/new-plan">{tc.newPlanCta}</Link>
          </Button>
          <Button size="sm" variant="ghost" onClick={onClose}>
            {tc.foodSkip}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[85%] space-y-2 rounded-2xl border bg-card p-3 text-sm">
      <p className="font-medium">{tc.exerciseAsk}</p>
      <p className="text-xs text-muted-foreground">{names.exercise(exercise.name)}</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="space-y-1">
          <span className="block text-xs text-muted-foreground">{tc.exerciseDay}</span>
          <NativeSelect value={dayId} onChange={(e) => setDayId(e.target.value)} className="h-9 w-40">
            {planDays.map((d) => (
              <option key={d.id} value={d.id}>
                {names.day(d.name)}
              </option>
            ))}
          </NativeSelect>
        </label>
        {cardio ? null : (
          <>
            <label className="space-y-1">
              <span className="block text-xs text-muted-foreground">{tc.exerciseSets}</span>
              <DecimalInput value={sets} onValueChange={(v) => setSets(v ?? 0)} className="h-9 w-16" />
            </label>
            <label className="space-y-1">
              <span className="block text-xs text-muted-foreground">{tc.exerciseReps}</span>
              <span className="flex items-center gap-1">
                <DecimalInput value={repsMin} onValueChange={(v) => setRepsMin(v ?? 0)} className="h-9 w-14" />
                <span className="text-muted-foreground">–</span>
                <DecimalInput value={repsMax} onValueChange={(v) => setRepsMax(v ?? 0)} className="h-9 w-14" />
              </span>
            </label>
          </>
        )}
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={add} disabled={pending || !dayId}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          {tc.exerciseAdd}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose} disabled={pending}>
          {tc.foodSkip}
        </Button>
      </div>
    </div>
  );
}

/** Debajo de la respuesta: pregunta si quiere sumar el alimento al día de hoy y cuánta cantidad. */
function FoodSuggestion({ food, onClose }: { food: CoachFood; onClose: () => void }) {
  const names = useContentNames();
  const t = useT();
  const tc = t.coach;
  const [grams, setGrams] = useState<number>(Math.round(food.suggestedGrams));
  const [meal, setMeal] = useState<Meal>(mealForNow());
  const [pending, start] = useTransition();
  const [added, setAdded] = useState(false);
  const k = (grams || 0) / 100;
  const kcal = Math.round(food.kcalPer100 * k);
  const r1 = (n: number) => Math.round(n * 10) / 10;

  function add() {
    if (!grams || grams <= 0) return;
    start(async () => {
      const res = await addCoachFoodToToday({
        name: food.name,
        kcalPer100: food.kcalPer100,
        proteinPer100: food.proteinPer100,
        carbsPer100: food.carbsPer100,
        fatPer100: food.fatPer100,
        grams,
        mealType: meal,
      });
      if (res.ok) {
        setAdded(true);
        toast.success(tc.foodAdded);
      } else toast.error(tc.error);
    });
  }

  if (added) {
    return (
      <p className="flex items-center gap-1.5 pl-1 text-xs text-success">
        <Check className="size-3.5" />
        {tc.foodAdded}
      </p>
    );
  }

  return (
    <div className="max-w-[85%] space-y-2 rounded-2xl border bg-card p-3 text-sm">
      <p className="font-medium">{tc.foodAsk}</p>
      <p className="text-xs text-muted-foreground tabular-nums">
        {names.food(food.name)} · {tc.foodPer100}: {food.kcalPer100} kcal · P {food.proteinPer100} · C {food.carbsPer100} · G {food.fatPer100}
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="space-y-1">
          <span className="block text-xs text-muted-foreground">{tc.foodAmount}</span>
          <DecimalInput value={grams} onValueChange={(v) => setGrams(v ?? 0)} className="h-9 w-24" />
        </label>
        <label className="space-y-1">
          <span className="block text-xs text-muted-foreground">{tc.foodMeal}</span>
          <NativeSelect value={meal} onChange={(e) => setMeal(e.target.value as Meal)} className="h-9 w-36">
            {MEALS.map((m) => (
              <option key={m} value={m}>
                {t.nutrition.meals[m]}
              </option>
            ))}
          </NativeSelect>
        </label>
      </div>
      <p className="text-xs tabular-nums text-muted-foreground">
        {grams > 0 ? `${kcal} kcal · P ${r1(food.proteinPer100 * k)} · C ${r1(food.carbsPer100 * k)} · G ${r1(food.fatPer100 * k)}` : ''}
      </p>
      <div className="flex gap-2">
        <Button size="sm" onClick={add} disabled={pending || !grams}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          {tc.foodAdd}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose} disabled={pending}>
          {tc.foodSkip}
        </Button>
      </div>
    </div>
  );
}

/** Debajo de la respuesta: el cambio que pidió el usuario, con un botón que lo aplica tal cual. */
function editErrorMessage(error: string | undefined, tc: ReturnType<typeof useT>['coach']): string {
  switch (error) {
    case 'NOT_FOUND':
      return tc.editNotFound;
    case 'NO_PLAN':
      return tc.exerciseNoPlan;
    case 'LAST_EXERCISE':
      return tc.editLastExercise;
    case 'ALREADY':
      return tc.exerciseAlready;
    case 'CHANGED':
      return tc.editUndoChanged;
    case 'FOOD_NOT_FOUND':
      return tc.editFoodNotFound;
    case 'AMBIGUOUS':
      return tc.editAmbiguous;
    case 'DAY_NEEDED':
      return tc.editDayNeeded;
    default:
      return tc.error;
  }
}

/** Lista de lo que se va a cambiar (o se cambió): una línea por cambio. */
function EditSummary({ edits, strike }: { edits: CoachEdit[]; strike?: boolean }) {
  return (
    <ul className={cn('space-y-0.5 text-xs text-muted-foreground', strike && 'line-through')}>
      {edits.map((e, i) => (
        <li key={i} className={edits.length > 1 ? 'flex gap-1.5' : undefined}>
          {edits.length > 1 ? <span aria-hidden>•</span> : null}
          <span>{e.summary}</span>
        </li>
      ))}
    </ul>
  );
}

function EditSuggestion({
  edits,
  alreadyApplied,
  initialUndo,
  initialCounts,
  failed,
  autoApply,
  onAutoApplyChange,
  onClose,
}: {
  edits: CoachEdit[];
  /** Se aplicó solo, apenas respondió el coach. */
  alreadyApplied: boolean;
  /** Cómo volver atrás los cambios aplicados solos. */
  initialUndo: CoachUndo | null;
  /** Cuántos de los cambios pedidos se pudieron aplicar solos. */
  initialCounts: { applied: number; total: number } | null;
  /** Se intentó aplicar solo y falló: queda el botón para reintentar. */
  failed: string | null;
  autoApply: boolean;
  onAutoApplyChange: (v: boolean) => void;
  onClose: () => void;
}) {
  const t = useT();
  const tc = t.coach;
  const [pending, start] = useTransition();
  const [state, setState] = useState<'pending' | 'applied' | 'undone'>(alreadyApplied ? 'applied' : 'pending');
  const [undo, setUndo] = useState<CoachUndo | null>(initialUndo);
  const [counts, setCounts] = useState(initialCounts);

  function apply() {
    start(async () => {
      const res = await applyCoachEdit(edits);
      if (res.ok) {
        setState('applied');
        setUndo(res.data?.undo ?? null);
        const applied = res.data?.applied ?? edits.length;
        const total = res.data?.total ?? edits.length;
        setCounts({ applied, total });
        toast.success(applied < total ? interpolate(tc.editPartial, { done: applied, total }) : tc.editApplied);
        return;
      }
      toast.error(editErrorMessage(res.error, tc));
    });
  }

  function undoEdit() {
    if (!undo) return;
    start(async () => {
      const res = await undoCoachEdit(undo);
      if (res.ok) {
        setState('undone');
        setUndo(null);
        toast.success(tc.editUndone);
        return;
      }
      toast.error(editErrorMessage(res.error, tc));
    });
  }

  if (state === 'undone') {
    return (
      <div className="max-w-[85%] space-y-1 pl-1">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Undo2 className="size-3.5" />
          {tc.editUndone}
        </p>
        <EditSummary edits={edits} strike />
      </div>
    );
  }

  if (state === 'applied') {
    return (
      <div className="max-w-[85%] space-y-1 pl-1">
        <p className="flex items-center gap-1.5 text-xs text-success">
          <Check className="size-3.5" />
          {counts && counts.applied < counts.total
            ? interpolate(tc.editPartial, { done: counts.applied, total: counts.total })
            : alreadyApplied
              ? tc.editAppliedAuto
              : tc.editApplied}
        </p>
        <EditSummary edits={edits} />
        {undo ? (
          <Button size="sm" variant="outline" onClick={undoEdit} disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Undo2 className="size-4" />}
            {tc.editUndo}
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="max-w-[85%] space-y-2 rounded-2xl border bg-card p-3 text-sm">
      <p className="font-medium">{tc.editAsk}</p>
      <EditSummary edits={edits} />
      {failed ? <p className="text-xs text-destructive">{editErrorMessage(failed, tc)}</p> : null}
      <div className="flex gap-2">
        <Button size="sm" onClick={apply} disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Pencil className="size-4" />}
          {tc.editApply}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose} disabled={pending}>
          {tc.foodSkip}
        </Button>
      </div>
      <label className="flex items-center justify-between gap-3 border-t pt-2 text-xs text-muted-foreground">
        {tc.editAutoToggle}
        <Switch checked={autoApply} onCheckedChange={onAutoApplyChange} aria-label={tc.editAutoToggle} />
      </label>
    </div>
  );
}

interface Props {
  /** Los mensajes de cada tema (cada tema es una conversación aparte). */
  initialThreads: Record<CoachTopic, CoachMessage[]>;
  /** Las conversaciones guardadas (archivadas), de la más reciente a la más vieja. */
  initialHistory: CoachHistoryItem[];
  usage: { used: number; limit: number };
  /** Los cambios que pide el cliente se aplican solos, sin tocar "Editar". */
  autoApply: boolean;
  /** Tema con que se abre (si no, el de la última charla). */
  initialTopic?: CoachTopic;
}

const TOPIC_ICONS: Record<CoachTopic, typeof Dumbbell> = {
  training: Dumbbell,
  nutrition: Salad,
  progress: TrendingUp,
  health: HeartPulse,
  general: MessageCircle,
};

/** Primer tema con charla: así se vuelve donde se estaba; sin charlas, "Entrenamiento". */
function firstTopic(threads: Record<CoachTopic, CoachMessage[]>): CoachTopic {
  let best: CoachTopic = 'training';
  let bestAt = '';
  for (const t of COACH_TOPICS) {
    const last = threads[t][threads[t].length - 1]?.createdAt ?? '';
    if (last > bestAt) {
      best = t;
      bestAt = last;
    }
  }
  return best;
}

/** Un mensaje del chat (burbuja). */
function Bubble({ m }: { m: CoachMessage }) {
  return (
    <div className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm',
          m.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground',
        )}
      >
        {m.content}
      </div>
    </div>
  );
}

/** Fecha corta de una conversación guardada ("12 nov"; con el año si es de otro año). */
function shortDate(iso: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(locale, sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Texto del separador de día: Hoy, Ayer o "lunes 10 de noviembre". */
function dayText(label: DayLabel, locale: string, today: string, yesterday: string): string {
  if (label.kind === 'today') return today;
  if (label.kind === 'yesterday') return yesterday;
  const d = new Date(`${label.key}T12:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  const text = d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
  // Solo la primera letra en mayúscula ("Viernes, 13 de noviembre").
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Conversaciones guardadas: la lista, y al tocar una se lee completa y se puede seguir. */
function HistoryPanel({
  items,
  busy,
  onClose,
  onResume,
}: {
  items: CoachHistoryItem[];
  busy: boolean;
  onClose: () => void;
  onResume: (item: CoachHistoryItem) => void;
}) {
  const { t, locale } = useI18n();
  const tc = t.coach;
  const tt = tc.topics;
  const th = tc.history;
  const [open, setOpen] = useState<CoachHistoryItem | null>(null);
  const [messages, setMessages] = useState<CoachMessage[] | null>(null);
  const [, start] = useTransition();

  function view(item: CoachHistoryItem) {
    setOpen(item);
    setMessages(null);
    start(async () => {
      const res = await loadCoachConversation({ id: item.id });
      if (res.ok && res.data) setMessages(res.data.messages);
      else {
        toast.error(tc.error);
        setOpen(null);
      }
    });
  }

  const count = (n: number) => (n === 1 ? th.one : interpolate(th.count, { n }));
  const nameOf = (i: CoachHistoryItem) => i.title || tt[i.topic];

  if (open) {
    const groups = groupByDay(messages ?? []);
    const Icon = TOPIC_ICONS[open.topic];
    return (
      <div className="flex min-h-[calc(100dvh-10rem)] flex-col">
        <div className="flex items-start gap-2 pb-3">
          <Button variant="ghost" size="icon" onClick={() => setOpen(null)} aria-label={th.back} className="-ml-2 size-9 shrink-0">
            <ArrowLeft className="size-4" />
          </Button>
          <div className="min-w-0">
            <p className="truncate text-base font-semibold">{nameOf(open)}</p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Icon className="size-3.5" aria-hidden="true" />
              {tt[open.topic]} · {shortDate(open.updatedAt, locale)} · {count(open.messageCount)}
            </p>
          </div>
        </div>
        <p className="rounded-lg bg-secondary px-3 py-1.5 text-xs text-muted-foreground">{th.reading}</p>
        <div className="flex-1 space-y-3 overflow-y-auto pb-4 pt-3">
          {messages === null ? (
            <p className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              {th.loading}
            </p>
          ) : (
            groups.map((g) => (
              <div key={g.key} className="space-y-3">
                <p className="sticky top-0 z-10 mx-auto w-fit rounded-full bg-secondary px-3 py-0.5 text-center text-[11px] font-medium text-muted-foreground">
                  {dayText(g.label, locale, tt.today, tt.yesterday)}
                </p>
                {g.items.map((m) => (
                  <Bubble key={m.id} m={m} />
                ))}
              </div>
            ))
          )}
        </div>
        <div className="sticky bottom-0 border-t bg-background pt-3">
          <Button className="w-full" onClick={() => onResume(open)} disabled={busy || messages === null}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <MessageCircle className="size-4" />}
            {th.resume}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100dvh-10rem)] flex-col">
      <div className="flex items-center gap-2 pb-3">
        <Button variant="ghost" size="icon" onClick={onClose} aria-label={th.back} className="-ml-2 size-9 shrink-0">
          <ArrowLeft className="size-4" />
        </Button>
        <h2 className="text-base font-semibold">{th.title}</h2>
      </div>
      {items.length === 0 ? (
        <p className="mx-auto max-w-sm py-10 text-center text-sm text-muted-foreground">{th.empty}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((i) => {
            const Icon = TOPIC_ICONS[i.topic];
            return (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={() => view(i)}
                  className="flex w-full items-center gap-3 rounded-xl border bg-card px-3 py-2.5 text-left transition-colors hover:bg-secondary"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-foreground">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{nameOf(i)}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {tt[i.topic]} · {shortDate(i.updatedAt, locale)} · {count(i.messageCount)}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function CoachChat({ initialThreads, initialHistory, usage, autoApply: initialAutoApply, initialTopic }: Props) {
  const { t, locale } = useI18n();
  const tc = t.coach;
  const tt = tc.topics;
  const th = tc.history;
  const [threads, setThreads] = useState<Record<CoachTopic, CoachMessage[]>>(initialThreads);
  const [history, setHistory] = useState<CoachHistoryItem[]>(initialHistory);
  const [showHistory, setShowHistory] = useState(false);
  const [topic, setTopic] = useState<CoachTopic>(() => initialTopic ?? firstTopic(initialThreads));
  const messages = threads[topic];
  // Alimento sugerido por mensaje de respuesta (sólo vive mientras la pantalla está abierta).
  const [foods, setFoods] = useState<Record<string, CoachFood>>({});
  const [exercises, setExercises] = useState<
    Record<string, { exercise: CoachExercise; planDays: PlanDayOption[] }>
  >({});
  const [edits, setEdits] = useState<
    Record<
      string,
      {
        edits: CoachEdit[];
        applied: boolean;
        undo: CoachUndo | null;
        counts: { applied: number; total: number } | null;
        failed: string | null;
      }
    >
  >({});
  const [autoApply, setAutoApply] = useState(initialAutoApply);
  const [draft, setDraft] = useState('');
  const [used, setUsed] = useState(usage.used);
  const [pending, start] = useTransition();
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, pending, topic]);

  const atLimit = used >= usage.limit;
  const groups = groupByDay(messages);

  function addMessage(forTopic: CoachTopic, msg: CoachMessage) {
    setThreads((all) => ({ ...all, [forTopic]: [...all[forTopic], msg] }));
  }

  function submit() {
    const text = draft.trim();
    if (!text || pending || atLimit) return;
    // La respuesta vuelve al tema en que se preguntó, aunque la persona cambie de tema mientras espera.
    const sentTopic = topic;
    const userMsg: CoachMessage = {
      id: `local-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };
    addMessage(sentTopic, userMsg);
    setDraft('');
    start(async () => {
      const res = await sendCoachMessage({ text, topic: sentTopic });
      if (res.ok && res.data) {
        const replyId = `reply-${Date.now()}`;
        const food = res.data.food;
        if (food) setFoods((f) => ({ ...f, [replyId]: food }));
        const proposed = res.data.edits;
        if (proposed.length > 0) {
          setEdits((x) => ({
            ...x,
            [replyId]: {
              edits: proposed,
              applied: res.data!.editApplied,
              undo: res.data!.editUndo,
              counts: res.data!.editCounts,
              failed: res.data!.editError,
            },
          }));
        }
        const exercise = res.data.exercise;
        if (exercise) {
          setExercises((x) => ({ ...x, [replyId]: { exercise, planDays: res.data!.planDays } }));
        }
        addMessage(sentTopic, {
          id: replyId,
          role: 'assistant',
          content: res.data!.reply,
          createdAt: new Date().toISOString(),
        });
        setUsed((n) => n + 1);
      } else {
        setThreads((all) => ({ ...all, [sentTopic]: all[sentTopic].filter((x) => x.id !== userMsg.id) }));
        setDraft(text);
        toast.error(res.error || tc.error);
      }
    });
  }

  function changeAutoApply(value: boolean) {
    setAutoApply(value);
    void setCoachAutoApply(value).then((res) => {
      if (!res.ok) {
        setAutoApply(!value);
        toast.error(tc.error);
      }
    });
  }

  /** Pone las conversaciones guardadas más nuevas primero (sin repetir ninguna). */
  function mergeHistory(saved: CoachHistoryItem[], without?: string) {
    setHistory((h) => {
      const ids = new Set(saved.map((x) => x.id));
      return [...saved, ...h.filter((x) => !ids.has(x.id) && x.id !== without)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
  }

  /** Empezar una conversación nueva: la actual NO se borra, queda guardada con su nombre en "Anteriores". */
  function newConversation() {
    const fromTopic = topic;
    start(async () => {
      const res = await archiveCoachConversation({ topic: fromTopic });
      if (!res.ok) {
        toast.error(tc.error);
        return;
      }
      setThreads((all) => ({ ...all, [fromTopic]: [] }));
      const saved = res.data?.saved ?? [];
      if (saved.length > 0) {
        mergeHistory(saved);
        toast.success(th.saved);
      }
    });
  }

  /** Seguir una conversación guardada: pasa a ser la abierta de su tema. */
  function resume(item: CoachHistoryItem) {
    start(async () => {
      const res = await reopenCoachConversation({ id: item.id });
      if (!res.ok || !res.data) {
        toast.error(tc.error);
        return;
      }
      const d = res.data;
      setThreads((all) => ({ ...all, [d.topic]: d.messages }));
      mergeHistory(d.saved, item.id);
      setTopic(d.topic);
      setShowHistory(false);
      toast.success(th.resumed);
    });
  }

  function pickSuggestion(text: string) {
    setDraft(text);
    inputRef.current?.focus();
  }

  const hints: Record<CoachTopic, string> = {
    training: tt.trainingHint,
    nutrition: tt.nutritionHint,
    progress: tt.progressHint,
    health: tt.healthHint,
    general: tt.generalHint,
  };
  const asks: Record<CoachTopic, [string, string]> = {
    training: [tt.trainingAsk1, tt.trainingAsk2],
    nutrition: [tt.nutritionAsk1, tt.nutritionAsk2],
    progress: [tt.progressAsk1, tt.progressAsk2],
    health: [tt.healthAsk1, tt.healthAsk2],
    general: [tt.generalAsk1, tt.generalAsk2],
  };

  if (showHistory) {
    return <HistoryPanel items={history} busy={pending} onClose={() => setShowHistory(false)} onResume={resume} />;
  }

  return (
    <div className="flex min-h-[calc(100dvh-10rem)] flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
        <p className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
          {interpolate(tc.usageToday, { used, limit: usage.limit })}
        </p>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/coach/memory">
              <Brain className="size-4" />
              {tc.memory.link}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/coach/new-plan">
              <Sparkles className="size-4" />
              {tc.newPlanCta}
            </Link>
          </Button>
        </div>
      </div>

      {/* Temas: cada uno es una charla aparte */}
      <div className="-mx-4 overflow-x-auto px-4 pb-2" role="tablist" aria-label={tt.label}>
        <div className="flex w-max gap-2">
          {COACH_TOPICS.map((id) => {
            const Icon = TOPIC_ICONS[id];
            const active = id === topic;
            const count = threads[id].length;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTopic(id)}
                className={cn(
                  'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors',
                  active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-foreground hover:bg-secondary',
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {tt[id]}
                {count > 0 && !active ? <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      </div>

      <label className="flex items-center justify-between gap-3 rounded-xl border bg-card px-3 py-2 text-xs">
        <span className="min-w-0">
          <span className="block text-sm font-medium text-foreground">{tc.editAutoToggle}</span>
          <span className="block text-muted-foreground">{tc.editAutoHint}</span>
        </span>
        <Switch checked={autoApply} onCheckedChange={changeAutoApply} aria-label={tc.editAutoToggle} />
      </label>

      <div className="flex-1 space-y-3 overflow-y-auto pb-4 pt-3">
        {messages.length === 0 ? (
          <div className="mx-auto max-w-md space-y-4 py-8 text-center">
            <p className="text-sm text-muted-foreground">{hints[topic]}</p>
            <div className="flex flex-col items-center gap-2">
              {asks[topic].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => pickSuggestion(q)}
                  disabled={pending || atLimit}
                  className="rounded-full border bg-card px-3.5 py-2 text-left text-sm transition-colors hover:bg-secondary disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{tc.empty}</p>
          </div>
        ) : (
          groups.map((g) => (
            <div key={g.key} className="space-y-3">
              <p className="sticky top-0 z-10 mx-auto w-fit rounded-full bg-secondary px-3 py-0.5 text-center text-[11px] font-medium text-muted-foreground">
                {dayText(g.label, locale, tt.today, tt.yesterday)}
              </p>
              {g.items.map((m) => (
                <div key={m.id} className="space-y-2">
                  <Bubble m={m} />
                  {edits[m.id] ? (
                    <div className="flex justify-start">
                      <EditSuggestion
                        edits={edits[m.id]!.edits}
                        alreadyApplied={edits[m.id]!.applied}
                        initialUndo={edits[m.id]!.undo}
                        initialCounts={edits[m.id]!.counts}
                        failed={edits[m.id]!.failed}
                        autoApply={autoApply}
                        onAutoApplyChange={changeAutoApply}
                        onClose={() => setEdits((x) => Object.fromEntries(Object.entries(x).filter(([id]) => id !== m.id)))}
                      />
                    </div>
                  ) : null}
                  {exercises[m.id] ? (
                    <div className="flex justify-start">
                      <ExerciseSuggestion
                        exercise={exercises[m.id]!.exercise}
                        planDays={exercises[m.id]!.planDays}
                        onClose={() => setExercises((x) => Object.fromEntries(Object.entries(x).filter(([id]) => id !== m.id)))}
                      />
                    </div>
                  ) : null}
                  {foods[m.id] ? (
                    <div className="flex justify-start">
                      <FoodSuggestion
                        food={foods[m.id]!}
                        onClose={() => setFoods((f) => Object.fromEntries(Object.entries(f).filter(([id]) => id !== m.id)))}
                      />
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ))
        )}
        {pending ? (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl bg-secondary px-3.5 py-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              {tc.sending}
            </div>
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      <div className="sticky bottom-0 space-y-1.5 border-t bg-background pt-3">
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={() => setShowHistory(true)} disabled={pending}>
            <History className="size-4" />
            {th.open}
            {history.length > 0 ? <span className="tabular-nums text-muted-foreground">({history.length})</span> : null}
          </Button>
          {messages.length > 0 ? (
            <Button variant="ghost" size="sm" onClick={newConversation} disabled={pending}>
              <Plus className="size-4" />
              {tc.reset}
            </Button>
          ) : null}
        </div>
        <div className="flex items-end gap-2">
          <Textarea
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={tc.inputPlaceholder}
            rows={2}
            maxLength={2000}
            disabled={pending || atLimit}
            className="min-h-11 flex-1 resize-none"
          />
          <Button
            onClick={submit}
            disabled={pending || atLimit || !draft.trim()}
            size="icon"
            aria-label={tc.send}
            className="size-11 shrink-0"
          >
            <Send className="size-4" />
          </Button>
        </div>
        <p className="text-[11px] text-muted-foreground">{tc.disclaimer}</p>
      </div>
    </div>
  );
}
