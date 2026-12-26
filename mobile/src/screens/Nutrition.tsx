import { useEffect, useState } from 'react';
import { DateTime } from 'luxon';
import { Bookmark, CalendarClock, ChefHat, CopyPlus, ListPlus, Plus, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CopyDietButton } from '@/features/nutrition/copy-diet-button';
import { CopyMealsDialog, type CopyContext } from '@/features/nutrition/copy-meals-dialog';
import { DayNavBar } from '@/features/nutrition/day-nav-bar';
import { DayTotalsCard } from '@/features/nutrition/day-totals-card';
import { EntryItem } from '@/features/nutrition/entry-item';
import { MealCard } from '@/features/nutrition/meal-card';
import type { Recipe } from '@/features/nutrition/recipe';
import { RecipeDialog } from '@/features/nutrition/recipe-dialog';
import type { Dictionary } from '@/i18n';
import { interpolate } from '@/i18n/interpolate';
import { localTodayISO } from '@/lib/date';
import { entriesToCopy, lastFoodDay, type CopyRequest, type CopyResult } from '@/lib/nutrition/copy-meals';
import type { AppData } from '@/lib/sync/data';
import { hasDiets } from '@/lib/sync/progress';
import { uuid, type QueuedOperation } from '@/lib/sync/engine';
import {
  dayData, dietItems, foodAddSchema, foodUpdateSchema, itemFromEntry, itemFromEstimate, missingDietMeals, mealFromEntries, MEAL_SAVE_OP, FOOD_ADD_OP, FOOD_DELETE_OP, FOOD_UPDATE_OP, MAX_ITEMS, MEALS,
  type AddItem, type EntryView, type Meal, type Nutrition as NutritionData,
} from '@/lib/sync/nutrition';
import Link from '../online/next-link';
import { askRecipe } from '../online/nutrition';
import { useText } from '../strings';
import { useNow } from '../use-now';
import { Card } from '../ui';
import { AddFoodSheet } from './AddFood';

/** La comida que le toca a esta hora, para cuando se llega desde un control del teléfono y no se dijo cuál. */
function mealForHour(hour: number): Meal {
  return hour < 11 ? 'BREAKFAST' : hour < 15 ? 'LUNCH' : hour < 19 ? 'MERIENDA' : 'DINNER';
}

/** Lo que tiene cambios sin subir, para marcarlo en la lista. */
function pendingEntries(outbox: QueuedOperation[]): Set<string> {
  const ids = new Set<string>();
  for (const op of outbox) {
    const p = op.payload as { items?: Array<{ id: string }>; entryId?: string };
    if (op.type === FOOD_ADD_OP) for (const item of p.items ?? []) ids.add(item.id);
    if (op.type === FOOD_UPDATE_OP && p.entryId) ids.add(p.entryId);
  }
  return ids;
}

export function Nutrition({
  t,
  data,
  outbox,
  onChange,
  initialDate = null,
  launch = null,
  onLaunched,
}: {
  /** El día con el que arranca (si se llegó desde el historial o el calendario). */
  initialDate?: string | null;
  /** Si un control del teléfono pidió escanear el código o sacar la foto, arranca con eso abierto. */
  launch?: 'scan' | 'photo' | null;
  /** Avisa que ya se usó el pedido (para que no se repita). */
  onLaunched?: () => void;
  t: Dictionary;
  data: AppData;
  outbox: QueuedOperation[];
  /** Guarda un cambio en el teléfono y trata de subirlo. */
  onChange: (type: string, payload: unknown) => Promise<void>;
}) {
  const now = useNow();
  const s = useText();
  const todayISO = localTodayISO(data.profile.timezone, DateTime.fromJSDate(now));
  /** null = hoy, así cambia solo a medianoche. */
  const [chosen, setChosen] = useState<string | null>(initialDate);
  const [addTo, setAddTo] = useState<Meal | null>(() =>
    launch ? mealForHour(DateTime.fromJSDate(now).setZone(data.profile.timezone).hour) : null,
  );
  // El pedido ya se usó al abrir: la pantalla de arriba lo olvida.
  const [launched] = useState(launch);
  useEffect(() => {
    if (launch) onLaunched?.();
  }, [launch, onLaunched]);
  const [savedTo, setSavedTo] = useState<Meal | null>(null);
  /** La comida del día que se está guardando como frecuente. */
  const [naming, setNaming] = useState<Meal | null>(null);
  const [error, setError] = useState<string | null>(null);

  const nutrition = data.nutrition;
  if (!nutrition) {
    return (
      <>
        <h1 className="text-2xl font-bold tracking-tight">{t.nutrition.title}</h1>
        <Card className="text-sm text-muted-foreground">{s.needOnce}</Card>
      </>
    );
  }

  const date = chosen && chosen <= lastFoodDay(todayISO) && chosen >= nutrition.since ? chosen : todayISO;
  const day = dayData(nutrition, date);
  const pending = pendingEntries(outbox);
  const diet = nutrition.diet;

  async function save(type: string, payload: unknown): Promise<boolean> {
    try {
      await onChange(type, payload);
      setError(null);
      return true;
    } catch {
      setError(s.saveFailed);
      return false;
    }
  }

  async function add(items: AddItem[], on: string = date): Promise<boolean> {
    // En tandas, y todas revisadas antes de guardar la primera: o entran todas o ninguna.
    const batches = [];
    for (let i = 0; i < items.length; i += MAX_ITEMS) {
      const batch = foodAddSchema.safeParse({ date: on, items: items.slice(i, i + MAX_ITEMS) });
      if (!batch.success) {
        setError(s.invalidValue);
        return false;
      }
      batches.push(batch.data);
    }
    for (const batch of batches) if (!(await save(FOOD_ADD_OP, batch))) return false;
    return true;
  }

  async function update(entryId: string, change: { quantity?: number; unit?: string; mealType?: Meal }): Promise<boolean> {
    const payload = foodUpdateSchema.safeParse({ entryId, ...change });
    if (!payload.success) {
      setError(s.invalidValue);
      return false;
    }
    return save(FOOD_UPDATE_OP, payload.data);
  }

  function duplicate(entryId: string) {
    const original = nutrition!.entries.find((e) => e.id === entryId);
    if (original) void add([itemFromEntry(original, original.mealType, 'duplicate', original.isEstimated, uuid())]);
  }

  /** Copiar o pegar con lo guardado en el teléfono: anda sin señal. */
  async function copy(request: CopyRequest, entryId?: string): Promise<CopyResult> {
    const source = entriesToCopy(nutrition!.entries, request).filter((e) => !entryId || e.id === entryId);
    if (source.length === 0) return 'empty';
    const items = source.map((e) => itemFromEntry(e, request.toMeal ?? e.mealType, 'copy', e.isEstimated, uuid()));
    return (await add(items, request.toDate)) ? { count: items.length } : 'error';
  }
  const copyContext: CopyContext = { date, todayISO, minISO: nutrition.since, onCopy: copy };

  /** "Copiar mi dieta": con lo guardado en el teléfono, anda sin señal. */
  async function copyDiet(): Promise<void> {
    if (diet && (await add(dietItems(diet, nutrition!.entries, date, uuid)))) toast.success(t.nutrition.diet.copied);
  }

  /** "Usar este": primero anota lo nuevo y recién después saca lo anterior, así nunca queda la comida vacía. */
  async function swapMeal(meal: Meal, old: string[], recipe: Recipe): Promise<boolean> {
    if (!(await add(recipe.ingredients.map((i) => itemFromEstimate(i, meal, uuid()))))) return false;
    for (const entryId of old) if (!(await save(FOOD_DELETE_OP, { entryId }))) return false;
    toast.success(t.nutrition.recipe.used);
    return true;
  }

  const row = (entry: EntryView) => (
    <EntryItem
      key={entry.id}
      entry={entry}
      target={day.target}
      pending={false}
      badge={pending.has(entry.id) ? <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-semibold text-warning">{s.pendingBadge}</span> : null}
      onSave={async (quantity, unit) => (quantity === entry.quantity && unit === entry.unit ? true : update(entry.id, { quantity, unit }))}
      onMove={(mealType) => void update(entry.id, { mealType })}
      onDuplicate={() => duplicate(entry.id)}
      onDelete={() => void save(FOOD_DELETE_OP, { entryId: entry.id })}
      copy={{ ...copyContext, onCopy: (request) => copy(request, entry.id) }}
    />
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{t.nutrition.title}</h1>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" className="text-muted-foreground" asChild>
            <Link href="/nutrition/plan" aria-label={t.nutrition.planWithAi}>
              <Sparkles className="size-4" />
            </Link>
          </Button>
          <CopyMealsDialog {...copyContext} meal={null}>
            <Button variant="ghost" size="sm" className="text-muted-foreground" aria-label={t.nutrition.copyPaste.open}>
              <CopyPlus className="size-4" />
            </Button>
          </CopyMealsDialog>
          <Button variant="ghost" size="icon" className="text-muted-foreground" asChild>
            <Link href="/nutrition/history" aria-label={t.nutrition.history.title}>
              <CalendarClock className="size-4" />
            </Link>
          </Button>
        </div>
      </div>

      <DayNavBar dateISO={date} todayISO={todayISO} minISO={nutrition.since} onGo={(iso) => setChosen(iso === todayISO ? null : iso)} />
      {date === nutrition.since ? (
        <p className="text-center text-xs text-muted-foreground">{s.lastDays}</p>
      ) : null}
      {error ? <Card className="border-warning text-sm text-warning">{error}</Card> : null}

      {day.target ? (
        <DayTotalsCard t={t} totals={day.totals} target={day.target} />
      ) : (
        <Card className="text-sm text-muted-foreground">
          {t.nutrition.noTarget} · {day.totals.kcal} kcal
        </Card>
      )}

      {diet && missingDietMeals(diet, nutrition.entries, date).length > 0 ? (
        <CopyDietButton locked={!hasDiets(data.access, now)} onCopy={copyDiet} />
      ) : null}

      {MEALS.map((m) => (
        <MealCard
          key={m}
          label={t.nutrition.meals[m]}
          kcal={day.mealTotals[m].kcal}
          emptyText={t.nutrition.emptyMeal}
          headerAction={
            day.meals[m].length > 0 ? (
              <Button variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={() => setNaming(m)}>
                <Bookmark className="size-3.5" />
                {t.nutrition.saveAsFrequent}
              </Button>
            ) : null
          }
          footer={
            <>
              <Button variant="secondary" size="sm" onClick={() => setAddTo(m)}>
                <Plus className="size-4" />
                {t.nutrition.addFood}
              </Button>
              <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setSavedTo(m)}>
                <ListPlus className="size-4" />
                {t.nutrition.addFrequent}
              </Button>
              <CopyMealsDialog {...copyContext} meal={m}>
                <Button variant="ghost" size="sm" className="text-muted-foreground">
                  <CopyPlus className="size-4" />
                  {t.nutrition.copyPaste.open}
                </Button>
              </CopyMealsDialog>
              {day.meals[m].length > 0 ? (
                <RecipeDialog
                  mealType={m}
                  items={day.meals[m].slice(0, 30).map(({ name, quantity, unit, kcal, proteinG, carbsG, fatG }) => ({ name, quantity, unit, kcal, proteinG, carbsG, fatG }))}
                  onAsk={askRecipe}
                  onUse={(recipe) => swapMeal(m, day.meals[m].map((e) => e.id), recipe)}
                >
                  <Button variant="outline" size="sm">
                    <ChefHat className="size-4" />
                    {t.nutrition.recipe.open}
                  </Button>
                </RecipeDialog>
              ) : null}
            </>
          }
        >
          {day.meals[m].map(row)}
        </MealCard>
      ))}

      {naming ? (
        <SaveMealSheet
          t={t}
          defaultName={t.nutrition.meals[naming]}
          onSave={(name) =>
            save(MEAL_SAVE_OP, mealFromEntries(uuid(), name, nutrition.entries.filter((e) => e.date === date && e.mealType === naming)))
          }
          onClose={() => setNaming(null)}
        />
      ) : null}
      {addTo ? <AddFoodSheet t={t} mealType={addTo} initialTab={launched ?? 'search'} nutrition={nutrition} onAdd={add} onClose={() => setAddTo(null)} /> : null}
      {savedTo ? <SavedMealSheet t={t} mealType={savedTo} nutrition={nutrition} onAdd={add} onClose={() => setSavedTo(null)} /> : null}
    </div>
  );
}

function SaveMealSheet({
  t,
  defaultName,
  onSave,
  onClose,
}: {
  t: Dictionary;
  defaultName: string;
  onSave: (name: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [name, setName] = useState(defaultName);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.nutrition.saveFrequentTitle}</DialogTitle>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="frequent-name">{t.nutrition.frequentNameLabel}</Label>
          <Input id="frequent-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        </div>
        <Button
          disabled={busy || name.trim().length < 2}
          onClick={async () => {
            setBusy(true);
            if (await onSave(name)) {
              toast.success(t.nutrition.toast.savedFrequent);
              onClose();
            } else setBusy(false);
          }}
        >
          {t.common.save}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function SavedMealSheet({
  t,
  mealType,
  nutrition,
  onAdd,
  onClose,
}: {
  t: Dictionary;
  mealType: Meal;
  nutrition: NutritionData;
  onAdd: (items: AddItem[]) => Promise<boolean>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.nutrition.frequentPickTitle}</DialogTitle>
        </DialogHeader>
        {nutrition.meals.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">{t.nutrition.frequentEmpty}</p>
        ) : (
          <ul className="max-h-72 divide-y overflow-y-auto">
            {nutrition.meals.map((meal) => (
              <li key={meal.id}>
                <button
                  type="button"
                  disabled={busy || meal.items.length === 0}
                  onClick={async () => {
                    setBusy(true);
                    if (await onAdd(meal.items.map((i) => itemFromEntry(i, mealType, 'meal', false, uuid())))) onClose();
                    else setBusy(false);
                  }}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left disabled:opacity-50"
                >
                  <span className="text-sm font-medium">{meal.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {interpolate(t.nutrition.frequentItems, { n: meal.items.length, kcal: Math.round(meal.items.reduce((s, i) => s + i.kcal, 0)) })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
