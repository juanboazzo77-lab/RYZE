/** En la app reemplaza a `src/features/onboarding/actions.ts` (ver `online-plugin.ts`). */
import type * as web from '@/features/onboarding/actions';
import { remoteAction } from './remote';

const send = remoteAction<(raw: unknown) => Promise<{ error?: string; next?: string }>>('onboarding.submit');

const analyze = remoteAction<(raw: unknown) => ReturnType<(typeof web)['analyzePhotos']>>('onboarding.analyzePhotos');

export const analyzePhotos: (typeof web)['analyzePhotos'] = (raw) => analyze(raw);

export const submitOnboarding: (typeof web)['submitOnboarding'] = async (raw) => {
  const result = await send(raw);
  if (result.error || !result.next) return { error: result.error ?? 'FAIL' };
  window.dispatchEvent(new CustomEvent('forza:onboarding-done', { detail: result.next }));
  return {};
};
