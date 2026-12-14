'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { useI18n } from '@/i18n/provider';
import { isChristmasSeason, isHolidayDay } from './dates';

/** La fecha se mira en el aparato (no en el servidor), así que recién se sabe después del primer dibujo. */
function useChristmas(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(isChristmasSeason()), []);
  return on;
}

// Posiciones fijas (no al azar): se ven repartidas y no cambian entre dibujos.
const FLAKES = Array.from({ length: 46 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  size: 3 + (i % 5),
  star: i % 5 === 0,
  duration: 9 + ((i * 7) % 9),
  delay: -((i * 13) % 17),
}));

/** Nieve por encima de la pantalla; no tapa los toques y se apaga con "reducir movimiento". */
export function SnowFall() {
  const on = useChristmas();
  useEffect(() => {
    if (!on) return;
    document.documentElement.dataset.xmas = 'on';
    return () => {
      delete document.documentElement.dataset.xmas;
    };
  }, [on]);
  if (!on) return null;
  return (
    <div className="xmas-snow" aria-hidden>
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className={f.star ? 'xmas-star' : undefined}
          style={{
            left: f.left + '%',
            ...(f.star ? { fontSize: f.size * 2 + 6 } : { width: f.size, height: f.size }),
            animationDuration: f.duration + 's',
            animationDelay: f.delay + 's',
          }}
        >
          {f.star ? '❄' : null}
        </span>
      ))}
    </div>
  );
}

const BULBS = ['#ff4d4f', '#ffc53d', '#3ddc84', '#4aa8ff'];
const SWAGS = 'M0 2 Q12.5 22 25 2 Q37.5 22 50 2 Q62.5 22 75 2 Q87.5 22 100 2';
/** Altura (px) del cable en esa posición (0 a 1), para que las luces cuelguen de él. */
const sag = (x: number) => 2 + 40 * ((x * 4) % 1) * (1 - ((x * 4) % 1));

/** Luces colgando de un cable bajo el encabezado. */
export function XmasLights() {
  const on = useChristmas();
  if (!on) return null;
  return (
    <div className="xmas-deco" aria-hidden>
      <svg viewBox="0 0 100 24" preserveAspectRatio="none">
        <path className="xmas-wire" d={SWAGS} />
      </svg>
      {Array.from({ length: 17 }, (_, i) => {
        const x = (i + 0.5) / 17;
        return (
          <span
            key={i}
            style={{ '--bulb': BULBS[i % BULBS.length], left: x * 100 + '%', top: sag(x), animationDelay: (i % 4) * 0.4 + 's' } as CSSProperties}
          />
        );
      })}
    </div>
  );
}

/** Nieve acumulada sobre la barra de abajo. */
export function SnowDrift() {
  const on = useChristmas();
  if (!on) return null;
  return (
    <svg className="xmas-drift" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden>
      <path d="M0 20V11C6 4 11 5 16 10S26 15 32 9s13-6 18 1 12 7 18 1 12-7 17-1 10 5 15 1v9Z" />
    </svg>
  );
}

/** Gorrito de Papá Noel sobre el logo (el contenedor tiene que ser `relative`). */
export function SantaHat() {
  const on = useChristmas();
  if (!on) return null;
  return (
    <svg className="xmas-hat" viewBox="0 0 32 28" aria-hidden>
      <path d="M4 21C6 10 13 3 20 4c5 1 8 6 9 11l-4-3c0 4 1 7 1 9Z" fill="#e5484d" />
      <rect x="2" y="19" width="27" height="7" rx="3.5" fill="#fff" stroke="#d4d4d8" strokeWidth="0.8" />
      <circle cx="28" cy="16" r="3.8" fill="#fff" stroke="#d4d4d8" strokeWidth="0.8" />
    </svg>
  );
}

/** Tarjeta en el inicio, sólo los días de las fiestas. */
export function HolidayGreeting() {
  const { t } = useI18n();
  const [on, setOn] = useState(false);
  useEffect(() => setOn(isHolidayDay()), []);
  if (!on) return null;
  return (
    <div className="xmas-banner">
      <span aria-hidden>🎄</span>
      <div>
        <p className="xmas-banner-title">{t.season.happyHolidays}</p>
        <p className="xmas-banner-text">{t.season.message}</p>
      </div>
      <span aria-hidden>🎁</span>
    </div>
  );
}
