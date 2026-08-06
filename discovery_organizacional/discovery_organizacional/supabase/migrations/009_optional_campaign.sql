-- Épico 01.02 — Processos criados via tela /processes/new podem não ter área
-- campaign_id passa a ser opcional (nullable)
ALTER TABLE processes
  ALTER COLUMN campaign_id DROP NOT NULL;
