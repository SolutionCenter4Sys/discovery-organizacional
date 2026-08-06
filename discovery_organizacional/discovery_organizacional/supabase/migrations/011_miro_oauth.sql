-- ============================================================
-- 011_miro_oauth.sql
-- Épico 02 — Feature 02.08 Importação de fluxograma do Miro
-- Guarda tokens OAuth por usuário (multi-tenant safe).
-- ============================================================

CREATE TABLE IF NOT EXISTS miro_oauth_tokens (
  id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID         NOT NULL,
  team_id       TEXT,
  access_token  TEXT         NOT NULL,
  refresh_token TEXT         NOT NULL,
  expires_at    TIMESTAMPTZ  NOT NULL,
  scope         TEXT,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_miro_oauth_user
  ON miro_oauth_tokens(user_id);

DROP TRIGGER IF EXISTS miro_oauth_tokens_updated_at ON miro_oauth_tokens;
CREATE TRIGGER miro_oauth_tokens_updated_at
  BEFORE UPDATE ON miro_oauth_tokens
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE miro_oauth_tokens ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE owner TEXT := current_user;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = current_schema()
      AND tablename  = 'miro_oauth_tokens'
      AND policyname = 'owner_all_miro_oauth_tokens'
  ) THEN
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO %I USING (true) WITH CHECK (true)',
      'owner_all_miro_oauth_tokens', 'miro_oauth_tokens', owner
    );
  END IF;
END $$;
