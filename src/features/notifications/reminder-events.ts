/** Se dispara cuando cambia algo que afecta a los avisos del teléfono (p. ej. un interruptor de Ajustes). */
export const REMINDERS_CHANGED_EVENT = 'forza:reminders-changed';

export function notifyRemindersChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(REMINDERS_CHANGED_EVENT));
}

/** La persona aceptó los avisos del teléfono: hay que registrar el aparato para los avisos remotos y rearmar los locales. */
export const NOTIFICATIONS_GRANTED_EVENT = 'forza:notifications-granted';

export function notifyNotificationsGranted() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(NOTIFICATIONS_GRANTED_EVENT));
    window.dispatchEvent(new Event(REMINDERS_CHANGED_EVENT));
  }
}
