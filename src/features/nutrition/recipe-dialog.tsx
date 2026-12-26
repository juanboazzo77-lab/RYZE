'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChefHat, Loader2, Shuffle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/i18n/provider';
import { interpolate } from '@/i18n/interpolate';
import type { Meal } from '@/lib/sync/nutrition';
import { safeAsk, type Recipe, type RecipeAnswer, type RecipeRequest } from './recipe';

export type { RecipeAnswer };

type Mode = RecipeRequest['mode'];

/** La receta de una comida del día: con esos alimentos o con otro plato parecido. La usan la web y la app. */
export function RecipeDialog({
  mealType,
  items,
  onAsk,
  onUse,
  children,
}: {
  mealType: Meal;
  /** Lo anotado en esa comida. */
  items: RecipeRequest['items'];
  onAsk: (request: RecipeRequest) => Promise<RecipeAnswer>;
  /** "Usar este": reemplaza la comida por el plato nuevo. Devuelve si se pudo. */
  onUse: (recipe: Recipe) => Promise<boolean>;
  children: React.ReactNode;
}) {
  const t = useT();
  const tr = t.nutrition.recipe;
  const meal = t.nutrition.meals[mealType];
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode | null>(null);
  const [wish, setWish] = useState('');
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<RecipeAnswer | null>(null);
  // Si cierra o vuelve atrás mientras se arma, la respuesta que llegue tarde se descarta.
  const turn = useRef(0);

  function reset() {
    turn.current += 1;
    setMode(null);
    setRecipe(null);
    setFailed(null);
    setBusy(false);
  }

  async function ask(next: Mode) {
    const mine = ++turn.current;
    setMode(next);
    setRecipe(null);
    setFailed(null);
    setBusy(true);
    const answer = await safeAsk(onAsk, {
      mealType,
      mode: next,
      ...(next === 'OTHER' && wish.trim() ? { wish: wish.trim() } : {}),
      items,
    });
    if (mine !== turn.current) return;
    setBusy(false);
    if (answer.data) setRecipe(answer.data);
    else setFailed(answer);
  }

  async function use(chosen: Recipe) {
    setBusy(true);
    const ok = await onUse(chosen).catch(() => false);
    setBusy(false);
    if (ok) {
      reset();
      setOpen(false);
    }
  }

  const failText = failed?.connection
    ? failed.error
    : failed?.error === 'LIMIT'
      ? tr.limit
      : failed?.error === 'FORBIDDEN_TIER'
        ? tr.locked
        : tr.error;

  const total = (recipe?.ingredients ?? []).reduce(
    (a, i) => ({ kcal: a.kcal + i.kcal, proteinG: a.proteinG + i.proteinG, carbsG: a.carbsG + i.carbsG, fatG: a.fatG + i.fatG }),
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  );
  // Con "los mismos alimentos" la lista es la de la persona, con sus cantidades.
  const lines =
    mode === 'OTHER'
      ? (recipe?.ingredients ?? []).map((i) => ({ name: i.name, amount: `${Math.round(i.grams)} g` }))
      : items.map((i) => ({ name: i.name, amount: `${i.quantity} ${i.unit}` }));

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{recipe ? recipe.title : interpolate(tr.title, { meal })}</DialogTitle>
        </DialogHeader>

        {mode === null ? (
          <div className="space-y-3">
            <button type="button" onClick={() => void ask('SAME')} className="w-full rounded-lg border p-3 text-left hover:bg-accent/50">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <ChefHat className="size-4" />
                {tr.same}
              </span>
              <span className="block text-xs text-muted-foreground">{tr.sameDesc}</span>
            </button>
            <div className="space-y-2 rounded-lg border p-3">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <Shuffle className="size-4" />
                {tr.other}
              </span>
              <span className="block text-xs text-muted-foreground">{tr.otherDesc}</span>
              <Textarea value={wish} onChange={(e) => setWish(e.target.value)} maxLength={200} rows={2} placeholder={tr.wishPh} />
              <Button variant="secondary" size="sm" onClick={() => void ask('OTHER')}>
                {tr.otherGo}
              </Button>
            </div>
          </div>
        ) : busy && !recipe ? (
          <p className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground" role="status">
            <Loader2 className="size-4 animate-spin" />
            {tr.loading}
          </p>
        ) : recipe ? (
          <div className="space-y-4 text-sm">
            <p className="text-muted-foreground tabular-nums">
              {interpolate(tr.minutes, { n: Math.round(recipe.minutes) })}
              {mode === 'OTHER'
                ? ` · ${Math.round(total.kcal)} kcal · P ${Math.round(total.proteinG)} · C ${Math.round(total.carbsG)} · G ${Math.round(total.fatG)}`
                : ''}
            </p>
            <div>
              <h3 className="font-semibold">{tr.ingredients}</h3>
              <ul className="divide-y">
                {lines.map((line, i) => (
                  <li key={i} className="flex justify-between gap-3 py-1.5">
                    <span className="min-w-0">{line.name}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">{line.amount}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-semibold">{tr.steps}</h3>
              <ol className="list-decimal space-y-1.5 pl-5">
                {recipe.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
            {mode === 'OTHER' ? (
              <div className="space-y-2">
                <Button className="w-full" disabled={busy} onClick={() => void use(recipe)}>
                  {busy ? <Loader2 className="size-4 animate-spin" /> : null}
                  {tr.use}
                </Button>
                <p className="text-center text-xs text-muted-foreground">{interpolate(tr.useHint, { meal })}</p>
                <Button variant="outline" className="w-full" disabled={busy} onClick={() => void ask('OTHER')}>
                  {tr.again}
                </Button>
              </div>
            ) : null}
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={reset}>
              <ArrowLeft className="size-4" />
              {tr.back}
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-warning" role="alert">
              {failText}
            </p>
            {failed?.error === 'FORBIDDEN_TIER' ? (
              <Button asChild>
                <Link href="/settings/plans">{t.pro.viewPlans}</Link>
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={reset}>
              <ArrowLeft className="size-4" />
              {tr.back}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
