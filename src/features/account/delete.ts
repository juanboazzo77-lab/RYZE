import 'server-only';
import { createSupabaseAdminClient } from '@/server/supabase/server';

/**
 * Elimina la cuenta y todos sus datos (cascada desde auth.users -> profile ->
 * el resto de las tablas, ver prisma/schema.prisma). Irreversible. Quien llama tiene que haber comprobado la sesión.
 */
export async function deleteUserAccount(userId: string): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    throw new Error(`No se pudo eliminar la cuenta: ${error.message}`);
  }
}
