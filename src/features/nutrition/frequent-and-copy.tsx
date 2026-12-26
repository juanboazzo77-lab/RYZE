'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import type { MealType } from '@prisma/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { useT } from '@/i18n/provider';
import { interpolate } from '@/i18n/interpolate';
import type { FrequentMeal } from './queries';
import { addMealToDay, copyDay, saveMealFromDay } from './actions';
import { CopyMealsDialog } from './copy-meals-dialog';
import { CopyDietButton } from './copy-diet-button';
import { copyDietToDay } from './meal-plan-actions';
import type { CopyRequest, CopyResult } from '@/lib/nutrition/copy-meals';

export function WebCopyDiet({ date, locked }: { date: string; locked: boolean }) {
  const t = useT();
  return (
    <CopyDietButton
      locked={locked}
      onCopy={async () => {
        const res = await copyDietToDay({ date });
        if (res.ok) toast.success(t.nutrition.diet.copied);
        else toast.error(t.nutrition.diet.error);
      }}
    />
  );
}

export function SaveFrequentDialog({
  date,
  mealType,
  defaultName,
  children,
}: {
  date: string;
  mealType: MealType;
  defaultName: string;
  children: React.ReactNode;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(defaultName);
  const [pending, start] = useTransition();

  function submit() {
    if (name.trim().length < 2) return;
    start(async () => {
      const res = await saveMealFromDay({ date, mealType, name: name.trim() });
      if (res.ok) {
        toast.success(t.nutrition.toast.savedFrequent);
        setOpen(false);
      } else toast.error(t.nutrition.toast.genericError);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.nutrition.saveFrequentTitle}</DialogTitle>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label>{t.nutrition.frequentNameLabel}</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </div>
        <Button onClick={submit} disabled={pending || name.trim().length < 2}>
          {pending ? t.common.saving : t.common.save}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export function FrequentPickDialog({
  date,
  mealType,
  meals,
  children,
}: {
  date: string;
  mealType: MealType;
  meals: FrequentMeal[];
  children: React.ReactNode;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  function pick(mealId: string) {
    start(async () => {
      const res = await addMealToDay({ mealId, date, mealType });
      if (res.ok) {
        toast.success(t.nutrition.toast.added);
        setOpen(false);
      } else toast.error(t.nutrition.toast.genericError);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.nutrition.frequentPickTitle}</DialogTitle>
        </DialogHeader>
        {meals.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            {t.nutrition.frequentEmpty}
          </p>
        ) : (
          <ul className="max-h-72 divide-y overflow-y-auto">
            {meals.map((m) => (
              <li key={m.id}>
                <button
                  disabled={pending}
                  onClick={() => pick(m.id)}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-secondary/50 disabled:opacity-50"
                >
                  <span className="text-sm font-medium">{m.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {interpolate(t.nutrition.frequentItems, { n: m.itemCount, kcal: m.kcal })}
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

/** "Copiar o pegar" en la web: lo hace el servidor. */
export async function copyOnServer(request: CopyRequest, entryId?: string): Promise<CopyResult> {
  const res = await copyDay({
    fromDate: request.fromDate,
    toDate: request.toDate,
    mealTypes: request.fromMeal ? [request.fromMeal] : undefined,
    toMealType: request.toMeal ?? undefined,
    entryId,
  });
  if (res.ok) return { count: res.data?.count ?? 0 };
  return res.error === 'EMPTY' ? 'empty' : 'error';
}

export function WebCopyDialog({
  date,
  todayISO,
  meal,
  children,
}: {
  date: string;
  todayISO: string;
  meal: MealType | null;
  children: React.ReactNode;
}) {
  return (
    <CopyMealsDialog date={date} todayISO={todayISO} meal={meal} onCopy={(request) => copyOnServer(request)}>
      {children}
    </CopyMealsDialog>
  );
}
