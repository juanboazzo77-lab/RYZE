import 'server-only';
import { prisma } from '@/server/db';

/** Cambia algunos campos del perfil del coach sin pisar el resto (lo crea si todavía no existe). */
export async function patchCoachProfile(
  userId: string,
  patch: { goal?: Record<string, unknown>; training?: Record<string, unknown> },
): Promise<void> {
  const goal = JSON.stringify(patch.goal ?? {});
  const training = JSON.stringify(patch.training ?? {});
  await prisma.$executeRaw`
    INSERT INTO "coach_profile" ("id", "user_id", "health", "food", "training", "goal", "lifestyle", "updated_at")
    VALUES (gen_random_uuid(), ${userId}::uuid, '{}'::jsonb, '{}'::jsonb, ${training}::jsonb, ${goal}::jsonb, '{}'::jsonb, now())
    ON CONFLICT ("user_id") DO UPDATE SET
      "training" = "coach_profile"."training" || EXCLUDED."training",
      "goal" = "coach_profile"."goal" || EXCLUDED."goal",
      "updated_at" = now()
  `;
}
