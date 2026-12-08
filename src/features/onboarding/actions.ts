'use server';

import { redirect } from 'next/navigation';
import { completeOnboarding } from './complete';
import { analyzeSignupPhotos, type AnalyzePhotosInput, type AnalyzePhotosResult } from './analyze';
import type { OnboardingPayload } from './schema';

export interface OnboardingResult {
  error?: string;
}

export async function analyzePhotos(raw: AnalyzePhotosInput): Promise<AnalyzePhotosResult> {
  return analyzeSignupPhotos(raw);
}

export async function submitOnboarding(raw: OnboardingPayload): Promise<OnboardingResult> {
  const done = await completeOnboarding(raw);
  if (done.error !== undefined) return { error: done.error };
  redirect(done.next);
}
