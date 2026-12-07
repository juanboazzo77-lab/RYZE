'use client';

import { useMemo } from 'react';
import { useI18n } from '@/i18n/provider';
import { dayName, equipmentName, exerciseName, foodName, servingName } from '.';

/** Para las pantallas: `const names = useContentNames(); names.exercise(ex.name)`. */
export function useContentNames() {
  const { locale } = useI18n();
  return useMemo(
    () => ({
      exercise: (name: string) => exerciseName(name, locale),
      food: (name: string) => foodName(name, locale),
      day: (name: string) => dayName(name, locale),
      equipment: (label: string) => equipmentName(label, locale),
      serving: (label: string) => servingName(label, locale),
    }),
    [locale],
  );
}
