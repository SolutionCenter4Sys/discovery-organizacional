-- ============================================================
-- Épico 01.03 — Pipeline ampliado de status
-- Adiciona process_stage (7 valores) como substituto de pipeline_stage
-- ============================================================

-- Nova coluna process_stage com os 7 estágios do ciclo de vida
ALTER TABLE processes
  ADD COLUMN IF NOT EXISTS process_stage TEXT DEFAULT 'created'
    CHECK (process_stage IN (
      'created',        -- Processo cadastrado, ainda sem fluxo
      'mapped',         -- Fluxo criado e validado
      'assessed',       -- Fluxo passou pelo questionário de automação
      'prioritized',    -- Marcado para automatizar
      'approved',       -- Decisão de avançar para dev
      'in_development', -- Time de automação atua
      'automated'       -- Robô em produção
    ));

-- Coluna para método de criação (Feature 01.02)
ALTER TABLE processes
  ADD COLUMN IF NOT EXISTS creation_method TEXT
    CHECK (creation_method IN (
      'imported',
      'manual',
      'ai_text',
      'ai_transcript',
      'ai_video'
    ));

-- Migrar dados existentes de pipeline_stage → process_stage
UPDATE processes
SET process_stage = CASE pipeline_stage
  WHEN 'identified'     THEN 'created'
  WHEN 'assessed'       THEN 'assessed'
  WHEN 'prioritized'    THEN 'prioritized'
  WHEN 'approved'       THEN 'approved'
  WHEN 'in_development' THEN 'in_development'
  WHEN 'automated'      THEN 'automated'
  ELSE 'created'
END
WHERE process_stage IS NULL OR process_stage = 'created';

-- ============================================================
-- Tabela de histórico de transições de estágio
-- ============================================================
CREATE TABLE IF NOT EXISTS process_stage_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  process_id UUID NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  from_stage TEXT CHECK (from_stage IN (
    'created', 'mapped', 'assessed',
    'prioritized', 'approved', 'in_development', 'automated'
  )),
  to_stage TEXT NOT NULL CHECK (to_stage IN (
    'created', 'mapped', 'assessed',
    'prioritized', 'approved', 'in_development', 'automated'
  )),
  changed_by UUID,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  note TEXT
);

CREATE INDEX IF NOT EXISTS idx_stage_history_process ON process_stage_history(process_id);
CREATE INDEX IF NOT EXISTS idx_stage_history_changed_at ON process_stage_history(changed_at);
