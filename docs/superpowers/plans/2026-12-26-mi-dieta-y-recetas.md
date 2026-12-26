# Mi dieta y recetas — plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (ejecución en la misma sesión). Steps use checkbox (`- [ ]`) syntax.

**Goal:** guardar la dieta de la IA, copiarla a cualquier día con un botón y pedir recetas por comida.

**Architecture:** una fila por persona en `saved_diet`; viaja en la foto de Nutrición de la app (`nutrition.diet`) para
copiar sin señal; la lógica de copiar y de ajustar recetas es pura y la comparten web y app; la receta es una función de
servidor nueva con el cupo diario `parse`.

**Tech Stack:** Next.js 15, Prisma, zod, vitest, Capacitor (`mobile/`).

**Spec:** `docs/superpowers/specs/2026-12-26-mi-dieta-y-recetas-design.md`

## Global Constraints

- Textos en es, en, pt, fr, de, it.
- Cambios de base sólo aditivos (se aplican solos al publicar). **No correr nada contra la base**: `.env` apunta a producción.
- Copiar y la pantalla de dieta piden `ai_meal_plan`; la receta gasta `parse` (`aiQuickPerDay`).
- El plato nuevo: ±10 % de las calorías de la comida original y sin alimentos excluidos ni alergias.
- Las apps hasta 2.6 siguen igual (todo campo nuevo es opcional).
- Sin commits ni push hasta que el usuario lo pida.

## Review Focus

1. Tocar "Copiar mi dieta" dos veces: la segunda no agrega nada (Task 1).
2. Dieta guardada ilegible o de otra forma: Nutrición abre igual, sin botón (Task 3).
3. "Usar este" no puede borrar sin haber anotado lo nuevo (Task 5: transacción en web; en la app primero agrega).
4. Comidas anotadas en "porción" o "unidad", no en gramos: la receta las acepta (Task 4).
5. La IA devuelve un alimento prohibido por alergia: se corrige o se saca, nunca se muestra (Task 4).

---

### Task 1: Copiar la dieta (lógica pura)

**Files:** Modify `src/lib/sync/nutrition.ts`; Test `src/lib/sync/diet.test.ts`

**Produces:**
- `dietSchema` = `{ meals: { type: Meal; items: { name, grams, kcal, proteinG, carbsG, fatG }[] }[] }`; `type Diet`
- `nutritionSchema` suma `diet: dietSchema.nullable().optional()`
- `missingDietMeals(diet: Diet, entries: Array<{date: string; mealType: Meal}>, date: string): Meal[]` (orden de `MEALS`, sin repetidos)
- `dietItems(diet: Diet, entries, date: string, newId: () => string): AddItem[]` (usa `itemFromEstimate`)

- [ ] Test: con desayuno ya anotado, `missingDietMeals` da las demás; `dietItems` no trae nada de desayuno; dos `SNACK`
  en la dieta entran las dos; aplicar el resultado con `applyFoodOp` y volver a pedir da `[]`; `foodAddSchema` acepta lo generado.
- [ ] Ver que falla, implementar, ver que pasa (`npx vitest run src/lib/sync/diet.test.ts`).

### Task 2: Guardar la dieta

**Files:** Modify `prisma/schema.prisma`, `src/server/user-db-guard.ts`, `src/features/nutrition/meal-plan-actions.ts`,
`src/server/mobile/progress-pages.ts`, `src/features/nutrition/meal-plan-flow.tsx`,
`src/app/(app)/nutrition/plan/page.tsx`, `mobile/src/online/progress-actions.ts`; Create
`prisma/migrations/20261226120000_saved_diet/migration.sql`, `src/server/nutrition/saved-diet.ts`;
Test `src/server/nutrition/saved-diet.test.ts`

**Produces:**
- `model SavedDiet { userId (@id), user, plan Json, createdAt, updatedAt }` → tabla `saved_diet`, FK con borrado en cascada, RLS encendido sin políticas. `'SavedDiet'` en `USER_MODELS`.
- `saveDiet(userId: string, plan: MealPlan): Promise<void>` (deleteMany + create)
- `readDiet(userId: string): Promise<MealPlan | null>` (`mealPlanSchema.safeParse`; ilegible → null)
- `generateMealPlanAction` guarda después de generar; si guardar falla, igual devuelve el plan.
- `MealPlanFlow` recibe `saved?: MealPlan | null` como estado inicial; `mealPlanScreen` y la página web se lo pasan.
- En la app `generateMealPlanAction` pasa a `{ changes: true }`.

- [ ] Test (con `@/server/user-db` simulado): `saveDiet` borra y crea; `readDiet` devuelve null con JSON ilegible.
- [ ] Ver que falla, implementar, `npx prisma generate`, ver que pasa.

### Task 3: La dieta llega a la app

**Files:** Modify `src/server/mobile/nutrition-snapshot.ts`, `src/lib/sync/progress.ts`, `src/server/mobile/access.ts`;
Test `src/server/mobile/nutrition-snapshot.test.ts`

**Produces:** `nutrition.diet`; `access.diets?: boolean`; `hasDiets(access, now): boolean` (igual que `hasStats`, con `until`).

- [ ] Test con base simulada: dieta guardada → `diet.meals`; sin dieta o ilegible → `null`. `hasDiets` se apaga pasado `until`.
- [ ] Ver que falla, implementar, ver que pasa.

### Task 4: La receta (servidor)

**Files:** Create `src/features/nutrition/recipe.ts`, `src/features/nutrition/recipe-actions.ts`;
Modify `src/server/ai/gateway.ts`, `src/server/ai/prompts/fitai.ts`, `src/server/mobile/rpc-table.ts`;
Test `src/features/nutrition/recipe.test.ts`

**Produces:**
- `recipeRequestSchema`: `{ mealType, mode: 'SAME'|'OTHER', wish?: string (≤200), items: { name (≤200), quantity, unit, kcal, proteinG, carbsG, fatG }[1..30] }`
- `recipeSchema` (salida de la IA): `{ title, minutes, ingredients: { name, grams, kcal, proteinG, carbsG, fatG }[], steps: string[1..12] }`; en `SAME` los `ingredients` pueden venir vacíos.
- `buildRecipe(ask: (correction?: string) => Promise<Recipe|null>, request, forbidden: string[]): Promise<Recipe|null>`:
  en `OTHER` exige ingredientes, pide una corrección si hay prohibidos o las calorías se van más de 10 %, después saca lo
  prohibido y escala al total original (`findForbidden`, `removeForbidden`, `scalePlanToKcal` de `meal-plan-fit`).
- `generateRecipe(...)` en gateway: `assertWithinLimits(..., 'parse')`, modelo `modelFor('parse')`, 1500 tokens; sólo lo entregado consume cupo.
- `getRecipeAction(raw): Promise<Result<Recipe>>` — errores `INVALID`, `FORBIDDEN_TIER` (cupo 0), `LIMIT`, `NOT_CONFIGURED`, `PROVIDER_ERROR`. RPC `recipe.get`.

- [ ] Test: acepta `unit: 'porción'`; corrige y escala a ±10 %; un ingrediente con un alérgeno nunca sale; `OTHER` sin ingredientes → null.
- [ ] Ver que falla, implementar, ver que pasa.

### Task 5: Botones en web y app

**Files:** Create `src/features/nutrition/copy-diet-button.tsx`, `src/features/nutrition/recipe-dialog.tsx`;
Modify `recipe-actions.ts`, `meal-plan-actions.ts`, `meal-section.tsx`, `src/app/(app)/nutrition/page.tsx`,
`mobile/src/screens/Nutrition.tsx`, `mobile/src/online/nutrition.ts`, los seis diccionarios, `src/app/dev-preview/nutrition/page.tsx`

**Consumes:** Task 1 (`dietItems`, `missingDietMeals`), Task 3 (`hasDiets`), Task 4 (`Recipe`, `getRecipeAction`).

**Produces:**
- `<CopyDietButton locked: boolean onCopy: () => Promise<boolean> />` (bloqueado → enlace a `/settings/plans`)
- `<RecipeDialog mealLabel items onAsk(request) onUse(recipe) />`
- `copyDietToDay({ date }): Promise<Result<{count:number}>>`; `replaceMealAction({ date, mealType, entryIds, ingredients })` en `$transaction`
- App: `askRecipe(request)` por RPC; "Usar este" agrega y después borra con las operaciones de siempre.
- Textos en `nutrition.diet` y `nutrition.recipe`.

- [ ] Implementar; `npx tsc --noEmit`, `npm run -s app:typecheck`, `npm run -s test`.

### Task 6: Recorrido y revisión

- [ ] `npm run -s app:build` y recorrido `.scratch/e2e-dieta.mjs` (servidor de mentira): copiar, que no duplique, receta, usar este, sin dieta no hay botón. Mirar las capturas.
- [ ] Web: vista de ejemplo en `dev-preview/nutrition`.
- [ ] Una revisión de todo el cambio por un agente sin contexto; arreglar lo que encuentre.
