import type { Metadata } from 'next';
import { getLocale } from '@/i18n/server';
import { requireUser } from '@/server/context';
import { OnboardingWizard } from '@/features/onboarding/wizard';

export const metadata: Metadata = { title: 'Onboarding' };

export default async function OnboardingPage() {
  const { profile } = await requireUser();
  // Antes de terminar el alta la cuenta todavía no eligió idioma: vale el de la pantalla.
  const locale = profile.onboardingCompletedAt ? profile.locale : ((await getLocale()).toUpperCase() as typeof profile.locale);

  return (
    <OnboardingWizard
      initial={{
        name: profile.name ?? '',
        unitSystem: profile.unitSystem,
        locale,
      }}
    />
  );
}

/** Las acciones de esta pantalla llaman a la IA con fotos, y al terminar el alta la primera rutina se sigue armando. */
export const maxDuration = 300;
