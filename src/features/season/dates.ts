/** El ambiente navideño se ve del 1 de diciembre al 8 de enero, con la fecha del aparato. Después se apaga solo. */
export function isChristmasSeason(now: Date = new Date()): boolean {
  const month = now.getMonth();
  return month === 11 || (month === 0 && now.getDate() <= 8);
}

/** El cartel de "¡Felices fiestas!" sale sólo en las fiestas: 24 y 25 de diciembre, 31 y 1 de enero. */
export function isHolidayDay(now: Date = new Date()): boolean {
  const month = now.getMonth();
  const day = now.getDate();
  return (month === 11 && (day === 24 || day === 25 || day === 31)) || (month === 0 && day === 1);
}
