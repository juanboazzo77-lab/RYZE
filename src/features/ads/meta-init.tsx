'use client';

import { useEffect } from 'react';
import { startMeta, trackRegistration } from './meta';

/** Espera un par de segundos para que el aviso de seguimiento de Apple aparezca con la app ya abierta y no sobre la carga. */
const START_DELAY_MS = 2500;

/**
 * Arranca la medición de Meta apenas se abre la app (sin UI), también antes de iniciar sesión: así se cuenta la
 * instalación aunque la persona todavía no se haya registrado.
 */
export function MetaStart() {
  useEffect(() => {
    const id = window.setTimeout(() => void startMeta(), START_DELAY_MS);
    return () => window.clearTimeout(id);
  }, []);
  return null;
}

/** Avisa el registro (y el inicio de la prueba) de una cuenta nueva, la primera vez que entra a la app ya registrada. */
export function MetaRegistration({ userId, accountCreatedAt }: { userId: string; accountCreatedAt: string }) {
  useEffect(() => {
    const id = window.setTimeout(() => void trackRegistration(userId, accountCreatedAt), START_DELAY_MS + 500);
    return () => window.clearTimeout(id);
  }, [userId, accountCreatedAt]);
  return null;
}
