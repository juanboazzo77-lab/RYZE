'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { useT } from '@/i18n/provider';
import { interpolate } from '@/i18n/interpolate';
import { lastFoodDay, suggestedDay, type CopyDirection, type CopyRequest, type CopyResult } from '@/lib/nutrition/copy-meals';
import { MEALS, type Meal } from '@/lib/sync/nutrition';
import { cn } from '@/lib/utils';

export interface CopyContext {
  /** El día que se está mirando. */
  date: string;
  todayISO: string;
  /** El día más viejo disponible (la app sólo guarda los últimos). */
  minISO?: string;
  onCopy: (request: CopyRequest) => Promise<CopyResult>;
}

/** El día y la comida elegidos, y el botón. */
export function CopyFields({
  date,
  todayISO,
  minISO,
  onCopy,
  meal,
  sendOnly = false,
  onDone,
}: CopyContext & {
  /** La comida desde la que se abrió; null = el día entero. */
  meal: Meal | null;
  /** Para un alimento suelto sólo tiene sentido pegarlo en otro lado. */
  sendOnly?: boolean;
  onDone: () => void;
}) {
  const t = useT();
  const tc = t.nutrition.copyPaste;
  const [direction, setDirection] = useState<CopyDirection>(sendOnly ? 'send' : 'bring');
  const [other, setOther] = useState(() => suggestedDay(sendOnly ? 'send' : 'bring', date, todayISO));
  const [otherMeal, setOtherMeal] = useState<Meal | null>(meal);
  const [busy, setBusy] = useState(false);

  const max = lastFoodDay(todayISO);
  const sameSpot = other === date && (meal === null || otherMeal === meal);
  const usable = Boolean(other) && other <= max && (!minISO || other >= minISO) && !sameSpot;

  function choose(next: CopyDirection) {
    setDirection(next);
    setOther(suggestedDay(next, date, todayISO));
  }

  async function submit() {
    setBusy(true);
    const request: CopyRequest =
      direction === 'bring'
        ? { fromDate: other, toDate: date, fromMeal: meal === null ? null : otherMeal, toMeal: meal }
        : { fromDate: date, toDate: other, fromMeal: meal, toMeal: meal === null ? null : otherMeal };
    const result = await onCopy(request);
    setBusy(false);
    if (result === 'empty') toast.error(tc.empty);
    else if (result === 'error') toast.error(t.nutrition.toast.genericError);
    else {
      toast.success(result.count === 1 ? tc.doneOne : interpolate(t.nutrition.copyDone, { n: result.count }));
      onDone();
    }
  }

  return (
    <div className="space-y-3">
      {sendOnly ? null : (
        <div className="grid grid-cols-2 gap-1 rounded-lg border bg-secondary p-1 text-sm">
          {(['bring', 'send'] as const).map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={direction === d}
              onClick={() => choose(d)}
              className={cn('rounded-md px-2 py-1.5 font-medium', direction === d ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground')}
            >
              {d === 'bring' ? tc.bring : tc.send}
            </button>
          ))}
        </div>
      )}
      <label className="block space-y-1.5">
        <span className="text-sm font-medium">{direction === 'bring' ? tc.fromDay : tc.toDay}</span>
        <Input type="date" value={other} min={minISO} max={max} onChange={(e) => setOther(e.target.value)} />
      </label>
      {meal === null ? null : (
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">{direction === 'bring' ? tc.fromMeal : tc.toMeal}</span>
          <NativeSelect value={otherMeal ?? meal} onChange={(e) => setOtherMeal(e.target.value as Meal)} className="h-10 w-full">
            {MEALS.map((m) => (
              <option key={m} value={m}>
                {t.nutrition.meals[m]}
              </option>
            ))}
          </NativeSelect>
        </label>
      )}
      <Button className="w-full" disabled={busy || !usable} onClick={() => void submit()}>
        {busy ? t.common.loading : direction === 'bring' ? tc.bringCta : tc.sendCta}
      </Button>
    </div>
  );
}

/** "Copiar o pegar" el día entero o una de sus comidas. */
export function CopyMealsDialog({ meal, children, ...context }: CopyContext & { meal: Meal | null; children: React.ReactNode }) {
  const t = useT();
  const tc = t.nutrition.copyPaste;
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{meal === null ? tc.dayTitle : interpolate(tc.mealTitle, { meal: t.nutrition.meals[meal] })}</DialogTitle>
        </DialogHeader>
        <CopyFields {...context} meal={meal} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
