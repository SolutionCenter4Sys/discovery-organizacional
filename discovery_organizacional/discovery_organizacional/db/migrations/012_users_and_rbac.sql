-- ============================================================
-- 012_users_and_rbac.sql
-- Phase 1 — Auth email/senha + RBAC (PLAT-01)
-- Tabela users, enum user_role, owner_user_id em processes
-- Idempotente: pode ser rodada várias vezes sem efeito colateral.
-- ============================================================

DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('admin', 'analista', 'respondente');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS users (
  id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT         UNIQUE NOT NULL,
  password_hash TEXT         NOT NULL,
  role          user_role    NOT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

ALTER TABLE processes
  ADD COLUMN IF NOT EXISTS owner_user_id UUID REFERENCES users(id);

DROP TRIGGER IF EXISTS users_updated_at ON users;
CREATE TRIGGER users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE users ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE owner TEXT := current_user;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = current_schema()
      AND tablename  = 'users'
      AND policyname = 'owner_all_users'
  ) THEN
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO %I USING (true) WITH CHECK (true)',
      'owner_all_users', 'users', owner
    );
  END IF;
END $$;
