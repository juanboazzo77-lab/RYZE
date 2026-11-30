import type { Metadata } from 'next';
import { getT } from '@/i18n/server';
import { CheckinView } from '@/features/checkin/checkin-view';
import { loadCheckinView } from '@/features/checkin/view-data';

export const metadata: Metadata = { title: 'Revisión semanal' };

export default async function CheckinPage() {
  const [{ t, locale }, data] = await Promise.all([getT(), loadCheckinView()]);
  return <CheckinView t={t} locale={locale} data={data} />;
}

/** Las acciones de esta pantalla llaman a la IA con fotos: necesitan más que los 10 s por defecto. */
export const maxDuration = 60;
