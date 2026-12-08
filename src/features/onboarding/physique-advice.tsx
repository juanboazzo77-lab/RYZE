'use client';

import { useState, useTransition } from 'react';
import { Check, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PhotoPicker } from '@/components/form/photo-picker';
import { interpolate } from '@/i18n/interpolate';
import type { Dictionary } from '@/i18n';
import { packPhotos } from '@/lib/image/photo-payload';
import { goalPair } from '@/lib/goals';
import { defaultWeeklyRateKg } from '@/lib/nutrition/targets';
import { analyzePhotos } from './actions';
import { GOALS_WITH_TARGET_WEIGHT, type OnboardingData } from './types';

/** Foto del físico, opcional: la IA recomienda objetivo y qué músculos priorizar, y se puede aplicar de un toque. */
export function PhysiqueAdvice({
  data,
  patch,
  t,
}: {
  data: OnboardingData;
  patch: (p: Partial<OnboardingData>) => void;
  t: Dictionary;
}) {
  const g = t.onboarding.goalPhotos;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const advice = data.advice;
  const applied = advice ? data.primaryGoal === advice.recommendedGoal : false;

  function analyze() {
    setError(null);
    start(async () => {
      const res = await analyzePhotos({
        sex: data.sex!,
        birthdate: data.birthdate,
        heightCm: data.heightCm,
        currentWeightKg: data.currentWeightKg,
        locale: data.locale === 'EN' ? 'EN' : 'ES',
        photos: packPhotos(data.photos),
      }).catch(() => ({ error: 'FAILED' as const, advice: undefined }));
      if (res.advice) patch({ advice: res.advice });
      else setError(res.error === 'LIMIT' ? g.limit : g.failed);
    });
  }

  function apply() {
    if (!advice) return;
    const second = data.secondaryGoal ?? (data.primaryGoal === 'STRENGTH' || data.primaryGoal === 'PERFORMANCE' ? data.primaryGoal : null);
    const pair = goalPair(second ? [advice.recommendedGoal, second] : [advice.recommendedGoal])!;
    patch({
      ...pair,
      weeklyRateKg: defaultWeeklyRateKg(pair.primaryGoal),
      targetWeightKg: GOALS_WITH_TARGET_WEIGHT.includes(pair.primaryGoal)
        ? (data.targetWeightKg ?? data.currentWeightKg)
        : null,
      musclePriorities: [...new Set([...data.musclePriorities, ...advice.muscles])].slice(0, 8),
    });
  }

  return (
    <div className="space-y-3 rounded-lg border border-dashed p-3">
      <div>
        <p className="text-sm font-medium">{g.title}</p>
        <p className="text-xs text-muted-foreground">{g.hint}</p>
      </div>
      <PhotoPicker
        value={data.photos}
        onChange={(photos) => patch({ photos, advice: null })}
        labels={{ add: g.add, remove: g.remove, max: g.max, error: g.error }}
      />
      {data.photos.length > 0 && !advice ? (
        <Button type="button" variant="outline" className="w-full" onClick={analyze} disabled={pending || !data.sex}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
          {pending ? g.analyzing : g.analyze}
        </Button>
      ) : null}
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
      {advice ? (
        <div className="space-y-2 rounded-lg bg-accent p-3 text-sm text-accent-foreground">
          <p className="font-semibold">{interpolate(g.recommends, { goal: t.enums.primaryGoal[advice.recommendedGoal] })}</p>
          <p>{advice.reasoning}</p>
          <p>
            <span className="font-medium">{g.improve}:</span> {advice.improvements}
          </p>
          <Button type="button" size="sm" className="w-full" onClick={apply} disabled={applied}>
            {applied ? <Check className="size-4" /> : null}
            {applied ? g.applied : g.apply}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
