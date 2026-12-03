import { Suspense } from 'react';
import Link from 'next/link';
import { ChevronLeft, Check, X, Crown, Star } from 'lucide-react';
import type { EntitlementTier } from '@prisma/client';
import type { Dictionary } from '@/i18n';
import { TIER_LIMITS, TRIAL_LIMITS, showAds } from '@/lib/plans/limits';
import { PLAN_ORDER, PLAN_PRICE_USD, BASIC_PRICE_USD, GYM_PRICE_USD, FEATURE_ROWS } from './plans';
import { PlanPriceSelector } from './plan-price-selector';
import { TrialRecapCard } from './trial-recap';
import type { TrialRecap } from './recap';
import { PlanSelectButton } from './plan-select-button';
import { RestorePurchasesButton } from './restore-purchases-button';
import { ManageBillingButton } from './manage-billing-button';
import { CheckoutReturnHandler } from './checkout-return-handler';
import { BillingNote } from './billing-note';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { interpolate } from '@/i18n/interpolate';

/** Pantalla de planes. Presentacional: la usa la página real y la vista de prueba para capturas. */
export function PlansView({
  t,
  currentTier,
  trial,
  hasSubscription,
  previewPlatform,
  recap,
  unitSystem = 'METRIC',
}: {
  t: Dictionary;
  currentTier: EntitlementTier;
  trial: { inTrial: boolean; daysLeft: number };
  hasSubscription: boolean;
  /** Sólo para capturas de pantalla de la tienda. */
  previewPlatform?: 'web' | 'ios' | 'android';
  /** Lo que la persona hizo en la app (sólo se muestra a quien todavía no paga). */
  recap?: TrialRecap | null;
  unitSystem?: 'METRIC' | 'IMPERIAL';
}) {
  const p = t.plans;
  // BASIC ya no se vende: lo reemplaza el plan GYM. Solo se muestra a quien todavía lo tiene contratado.
  const tiers = PLAN_ORDER.filter((tier) => tier !== 'BASIC' || currentTier === 'BASIC');
  return (
    <div className="space-y-4">
      <Suspense fallback={null}>
        <CheckoutReturnHandler successMessage={p.purchaseSuccess} />
      </Suspense>
      <Link
        href="/settings"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" />
        {t.settings.title}
      </Link>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{p.title}</h1>
        <p className="text-sm text-muted-foreground">{p.subtitle}</p>
      </div>

      {recap ? (
        <TrialRecapCard t={t} recap={recap} ended={!trial.inTrial} unitSystem={unitSystem} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiers.map((tier) => {
          const limits = tier === 'FREE' ? TRIAL_LIMITS : TIER_LIMITS[tier];
          const isCurrent = tier === currentTier;
          const isTop = tier === 'COACH';
          const isMostChosen = tier === 'PRO';

          return (
            <Card
              key={tier}
              className={cn(
                'relative flex flex-col',
                isTop && 'border-primary shadow-md',
              )}
            >
              {isTop ? (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge className="gap-1">
                    <Crown className="size-3" />
                    {p.topPlan}
                  </Badge>
                </div>
              ) : null}
              {isMostChosen ? (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge variant="secondary" className="gap-1">
                    <Star className="size-3" />
                    {p.mostChosen}
                  </Badge>
                </div>
              ) : null}
              <CardHeader className="pb-2 text-center">
                <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  {p.tiers[tier].name}
                </p>
                {tier === 'FREE' ? (
                  <p className="text-3xl font-bold tabular-nums">{p.free}</p>
                ) : null}
                <p className="text-xs text-muted-foreground">{p.tiers[tier].tagline}</p>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4">
                <ul className="flex-1 space-y-2 text-sm">
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>
                      {limits.aiCoachMessagesPerDay} {p.features.aiCoachMessages}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>
                      {limits.aiPlansPerMonth} {p.features.aiPlans}
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    {showAds({ tier }) ? (
                      <X className="mt-0.5 size-4 shrink-0 text-muted-foreground/50" />
                    ) : (
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    )}
                    <span className={cn(showAds({ tier }) && 'text-muted-foreground/70')}>
                      {p.features.noAds}
                    </span>
                  </li>
                  {FEATURE_ROWS.map((feature) => {
                    const included = limits.features[feature];
                    return (
                      <li key={feature} className="flex items-start gap-2">
                        {included ? (
                          <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                        ) : (
                          <X className="mt-0.5 size-4 shrink-0 text-muted-foreground/50" />
                        )}
                        <span className={cn(!included && 'text-muted-foreground/70')}>
                          {p.features[feature]}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                {tier === 'FREE' ? (
                  isCurrent ? (
                    trial.inTrial ? (
                      <div className="space-y-2">
                        <p className="text-center text-xs font-medium text-success">
                          {interpolate(p.trialDaysLeft, { n: trial.daysLeft })}
                        </p>
                        <Badge variant="secondary" className="w-full justify-center py-2 text-sm">
                          {p.currentPlan}
                        </Badge>
                      </div>
                    ) : (
                      <p className="text-center text-xs font-medium text-warning">{p.trialExpired}</p>
                    )
                  ) : null
                ) : tier === 'BASIC' || tier === 'GYM' ? (
                  <div className="space-y-3">
                    <p className="text-center text-3xl font-bold tabular-nums">
                      {interpolate(p.basicPrice, { price: (tier === 'GYM' ? GYM_PRICE_USD : BASIC_PRICE_USD).toFixed(2) })}
                    </p>
                    {isCurrent ? (
                      <Badge variant="secondary" className="w-full justify-center py-2 text-sm">
                        {p.currentPlan}
                      </Badge>
                    ) : (
                      <PlanSelectButton
                        tier={tier}
                        duration="monthly"
                        label={p.choose}
                        comingSoonMessage={p.comingSoon}
                        purchasingLabel={p.purchasing}
                        successMessage={p.purchaseSuccess}
                        errorMessage={p.purchaseError}
                        variant="outline"
                      />
                    )}
                  </div>
                ) : (
                  <PlanPriceSelector
                    tier={tier}
                    prices={PLAN_PRICE_USD[tier]}
                    isCurrent={isCurrent}
                    durationLabels={{
                      monthly: p.durations.monthly,
                      '3month': p.durations.threeMonth,
                      '6month': p.durations.sixMonth,
                      '12month': p.durations.twelveMonth,
                    }}
                    perMonthLabel={p.perMonth}
                    savingsBadge={p.savingsBadge}
                    billedPer={p.billedPer}
                    equivalentMonthly={p.equivalentMonthly}
                    currentPlanLabel={p.currentPlan}
                    chooseLabel={p.choose}
                    comingSoonMessage={p.comingSoon}
                    purchasingLabel={p.purchasing}
                    successMessage={p.purchaseSuccess}
                    errorMessage={p.purchaseError}
                    variant={isTop ? 'default' : 'outline'}
                  />
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <BillingNote
        webNote={p.billingNote}
        iosNote={p.autoRenewIos}
        androidNote={p.autoRenewAndroid}
        termsLabel={t.auth.termsLink}
        privacyLabel={t.auth.privacyLink}
        previewPlatform={previewPlatform}
      />
      <RestorePurchasesButton
        label={p.restorePurchases}
        restoringLabel={p.restoring}
        successMessage={p.restoreSuccess}
        nothingFoundMessage={p.restoreNothingFound}
      />
      <ManageBillingButton
        hasSubscription={hasSubscription}
        label={p.manageBilling}
        openingLabel={p.openingPortal}
        errorMessage={p.manageBillingError}
      />
    </div>
  );

}
