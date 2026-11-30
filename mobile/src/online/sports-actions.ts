/** En la app reemplaza a `src/features/sports/actions.ts` (ver `online-plugin.ts`). */
import type * as web from '@/features/sports/actions';
import { remoteAction } from './remote';

type Actions = typeof web;

/** La lista que se ve la arma el servidor: después de un cambio hay que volver a pedirla. */
const sports = <N extends keyof Actions>(name: N) => {
  const send = remoteAction<(raw: unknown) => Promise<{ ok?: boolean }>>(`sports.${name}`, { changes: true });
  return (async (raw: unknown) => {
    const result = await send(raw);
    if (result.ok) window.dispatchEvent(new Event('forza:refresh'));
    return result;
  }) as unknown as Actions[N];
};

export const addSport = sports('addSport');
export const updateSport = sports('updateSport');
export const deleteSport = sports('deleteSport');
export const addCompetition = sports('addCompetition');
export const deleteCompetition = sports('deleteCompetition');
