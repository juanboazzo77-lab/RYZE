'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { Locale as PrismaLocale } from '@prisma/client';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/server/supabase/server';
import { prisma } from '@/server/db';
import { getDictionary } from '@/i18n';
import { isLocale, LOCALE_PICK_COOKIE } from '@/i18n/config';
import { getLocale } from '@/i18n/server';
import { safeNext } from '@/lib/safe-next';

export interface AuthActionState {
  error?: string;
  message?: string;
}

const emailSchema = z.string().email();
const passwordSchema = z.string().min(8);

function appUrl() {
  return process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
}

/** Si eligió idioma en la pantalla de entrar, queda en la cuenta: también los textos de la IA salen en ese idioma. */
async function savePickedLocale(userId: string) {
  const store = await cookies();
  const picked = store.get(LOCALE_PICK_COOKIE)?.value;
  if (!isLocale(picked)) return;
  try {
    await prisma.profile.updateMany({
      where: { id: userId },
      data: { locale: picked.toUpperCase() as PrismaLocale, prefsEditedAt: new Date() },
    });
    store.delete(LOCALE_PICK_COOKIE);
  } catch (e) {
    // El idioma no puede impedir entrar.
    console.error('[auth] no se pudo guardar el idioma', e);
  }
}

export async function signInAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const t = getDictionary(await getLocale());
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const next = String(formData.get('next') ?? '/dashboard');

  if (!emailSchema.safeParse(email).success || !password) {
    return { error: t.auth.fillFields };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: t.auth.invalidCredentials };
  if (data.user) await savePickedLocale(data.user.id);

  redirect(safeNext(next, '/dashboard'));
}

export async function signUpAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const t = getDictionary(await getLocale());
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const name = String(formData.get('name') ?? '').trim();
  // Quien llega desde el QR de un gimnasio vuelve a la página de ese gimnasio al terminar (solo rutas de este sitio).
  const next = safeNext(String(formData.get('next') ?? ''), '/onboarding');

  if (!emailSchema.safeParse(email).success) return { error: t.auth.fillFields };
  if (!passwordSchema.safeParse(password).success) return { error: t.auth.passwordTooShort };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${appUrl()}/auth/callback?next=${encodeURIComponent(next)}`,
      data: name ? { full_name: name } : undefined,
    },
  });
  if (error) return { error: error.message };

  // Si el proyecto no exige confirmación de email, ya hay sesión.
  if (data.session) redirect(next);
  return { message: t.auth.checkEmail };
}

export async function requestPasswordResetAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const t = getDictionary(await getLocale());
  const email = String(formData.get('email') ?? '').trim();
  if (!emailSchema.safeParse(email).success) return { error: t.auth.fillFields };

  const supabase = await createSupabaseServerClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${appUrl()}/auth/callback?next=/reset-password`,
  });
  // Respuesta neutra: no revelar si el email existe.
  return { message: t.auth.resetSent };
}

export async function updatePasswordAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const t = getDictionary(await getLocale());
  const password = String(formData.get('password') ?? '');
  if (!passwordSchema.safeParse(password).success) return { error: t.auth.passwordTooShort };

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: t.auth.invalidCredentials };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };

  // La persona ya entró con el enlace del mail: con la contraseña nueva se la deja adentro, sin pedirle que
  // vuelva a iniciar sesión. (Un dueño de gimnasio cae directo en "Mi gimnasio": lo resuelve el layout.)
  redirect('/dashboard');
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  // Este teléfono deja de recibir avisos de la cuenta que se cierra (se vuelve a registrar al iniciar sesión).
  try {
    const { data } = await supabase.auth.getUser();
    if (data.user) await prisma.deviceToken.deleteMany({ where: { userId: data.user.id } });
  } catch {
    /* cerrar sesión no depende de esto */
  }
  await supabase.auth.signOut();
  redirect('/login');
}
