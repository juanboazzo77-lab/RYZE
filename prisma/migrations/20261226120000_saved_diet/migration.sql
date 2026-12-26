-- "Mi dieta": la ultima dieta que armo la IA, una por persona. Es aditivo.
CREATE TABLE IF NOT EXISTS "saved_diet" (
  "user_id" UUID NOT NULL,
  "plan" JSONB NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "saved_diet_pkey" PRIMARY KEY ("user_id"),
  CONSTRAINT "saved_diet_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profile"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
-- Sin politicas: nadie entra por la API publica de Supabase, solo el servidor.
ALTER TABLE "saved_diet" ENABLE ROW LEVEL SECURITY;
