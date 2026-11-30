/**
 * En la app reemplaza a `actions.ts`, `class-actions.ts` y `challenge-actions.ts` de `src/features/gym` (ver
 * `online-plugin.ts`).
 */
import type * as member from '@/features/gym/actions';
import type * as classes from '@/features/gym/class-actions';
import type * as challenges from '@/features/gym/challenge-actions';
import { remoteAction } from './remote';

/** Entrar o salir de un gimnasio cambia lo que incluye la cuenta: se vuelven a bajar los datos. */
export const joinGym = remoteAction<(typeof member)['joinGym']>('gym.join', { changes: true });
export const leaveMyGym = remoteAction<(typeof member)['leaveMyGym']>('gym.leave', { changes: true });
export const setMyShareActivity = remoteAction<(typeof member)['setMyShareActivity']>('gym.share');

export const bookMyClass = remoteAction<(typeof classes)['bookMyClass']>('gym.book');
export const cancelMyClass = remoteAction<(typeof classes)['cancelMyClass']>('gym.cancel');
export const joinMyWaitlist = remoteAction<(typeof classes)['joinMyWaitlist']>('gym.joinWaitlist');
export const leaveMyWaitlist = remoteAction<(typeof classes)['leaveMyWaitlist']>('gym.leaveWaitlist');

export const joinMyChallenge = remoteAction<(typeof challenges)['joinMyChallenge']>('gym.joinChallenge');
export const leaveMyChallenge = remoteAction<(typeof challenges)['leaveMyChallenge']>('gym.leaveChallenge');
