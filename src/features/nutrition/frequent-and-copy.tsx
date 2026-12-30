'use client';

import { toast } from 'sonner';
import type { MealType } from '@prisma/client';
import { useT } from '@/i18n/provider';
import { copyDay } from './actions';
import { CopyMealsDialog } from './copy-meals-dialog';
import { CopyDietButton, CopyDietMealButton } from './copy-diet-button';
import { copyDietMealToDay, copyDietToDay } from './meal-plan-actions';
import type { CopyRequest, CopyResult } from '@/lib/nutrition/copy-meals';
import type { DietMealState } from '@/lib/sync/nutrition';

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

/** "Copiar de mi dieta" en una comida, en la web: lo hace el servidor. */
export function WebCopyDietMeal({ date, mealType, state }: { date: string; mealType: MealType; state: DietMealState }) {
  const t = useT();
  return (
    <CopyDietMealButton
      state={state}
      mealLabel={t.nutrition.meals[mealType]}
      onCopy={async () => {
        const res = await copyDietMealToDay({ date, mealType });
        if (res.ok) toast.success(t.nutrition.diet.mealCopied);
        else toast.error(t.nutrition.diet.error);
      }}
    />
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
