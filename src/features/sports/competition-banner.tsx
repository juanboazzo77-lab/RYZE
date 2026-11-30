import type { Profile } from '@prisma/client';
import { getT } from '@/i18n/server';
import { CompetitionBannerView } from './competition-banner-view';
import { getUpcomingCompetitions } from './queries';

/** Banner del dashboard con la competencia más próxima (dentro de 60 días). */
export async function CompetitionBanner({ profile }: { profile: Profile }) {
  const comps = await getUpcomingCompetitions(profile, 60);
  const next = comps[0];
  if (!next) return null;

  const { t, locale } = await getT();
  return <CompetitionBannerView t={t} locale={locale} next={next} />;
}
