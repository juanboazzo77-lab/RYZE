'use client';

import { BookmarkPlus, ChefHat, CopyPlus, ListPlus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import type { MealType } from '@prisma/client';
import { Button } from '@/components/ui/button';
import { useT } from '@/i18n/provider';
import type { MacroTotals } from '@/lib/nutrition/food-math';
import type { DayEntry, FrequentMeal } from './queries';
import { EntryRow } from './entry-row';
import { MealCard } from './meal-card';
import { AddFoodDialog } from './add-food-dialog';
import { FrequentPickDialog, SaveFrequentDialog, WebCopyDialog } from './frequent-and-copy';
import { RecipeDialog } from './recipe-dialog';
import { getRecipeAction, replaceMealAction } from './recipe-actions';

export function MealSection({
  date,
  todayISO,
  mealType,
  entries,
  total,
  target,
  frequentMeals,
}: {
  date: string;
  todayISO: string;
  mealType: MealType;
  entries: DayEntry[];
  total: MacroTotals;
  /** Objetivo diario de la persona, para mostrar qué parte del día es cada alimento. */
  target: MacroTotals | null;
  frequentMeals: FrequentMeal[];
}) {
  const t = useT();
  const label = t.nutrition.meals[mealType];

  return (
    <MealCard
      label={label}
      kcal={total.kcal}
      emptyText={t.nutrition.emptyMeal}
      headerAction={
        entries.length > 0 ? (
          <SaveFrequentDialog date={date} mealType={mealType} defaultName={label}>
            <Button variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground">
              <BookmarkPlus className="size-3.5" />
              {t.nutrition.saveAsFrequent}
            </Button>
          </SaveFrequentDialog>
        ) : null
      }
      footer={
        <>
          <AddFoodDialog date={date} mealType={mealType}>
            <Button variant="secondary" size="sm">
              <Plus className="size-4" />
              {t.nutrition.addFood}
            </Button>
          </AddFoodDialog>
          <FrequentPickDialog date={date} mealType={mealType} meals={frequentMeals}>
            <Button variant="ghost" size="sm" className="text-muted-foreground">
              <ListPlus className="size-4" />
              {t.nutrition.addFrequent}
            </Button>
          </FrequentPickDialog>
          <WebCopyDialog date={date} todayISO={todayISO} meal={mealType}>
            <Button variant="ghost" size="sm" className="text-muted-foreground">
              <CopyPlus className="size-4" />
              {t.nutrition.copyPaste.open}
            </Button>
          </WebCopyDialog>
          {entries.length > 0 ? (
            <RecipeDialog
              mealType={mealType}
              items={entries.slice(0, 30).map(({ name, quantity, unit, kcal, proteinG, carbsG, fatG }) => ({ name, quantity, unit, kcal, proteinG, carbsG, fatG }))}
              onAsk={getRecipeAction}
              onUse={async (recipe) => {
                const res = await replaceMealAction({ date, mealType, entryIds: entries.map((e) => e.id), ingredients: recipe.ingredients });
                if (res.ok) toast.success(t.nutrition.recipe.used);
                else toast.error(t.nutrition.toast.genericError);
                return Boolean(res.ok);
              }}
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
      {entries.map((e) => (
        <EntryRow key={e.id} entry={e} target={target} date={date} todayISO={todayISO} />
      ))}
    </MealCard>
  );
}
