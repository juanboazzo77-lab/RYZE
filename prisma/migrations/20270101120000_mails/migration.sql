-- Mails de novedades, bienvenida e inactivos. Es aditivo.
CREATE TABLE IF NOT EXISTS "mail_sent" (
  "user_id" UUID NOT NULL,
  "key" TEXT NOT NULL,
  "sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "mail_sent_pkey" PRIMARY KEY ("user_id", "key"),
  CONSTRAINT "mail_sent_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profile"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS "mail_opt_out" (
  "user_id" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "mail_opt_out_pkey" PRIMARY KEY ("user_id"),
  CONSTRAINT "mail_opt_out_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profile"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE IF NOT EXISTS "mail_setting" (
  "id" TEXT NOT NULL,
  "automatic" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "mail_setting_pkey" PRIMARY KEY ("id")
);
-- Sin politicas: nadie entra por la API publica de Supabase, solo el servidor.
ALTER TABLE "mail_sent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mail_opt_out" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mail_setting" ENABLE ROW LEVEL SECURITY;
