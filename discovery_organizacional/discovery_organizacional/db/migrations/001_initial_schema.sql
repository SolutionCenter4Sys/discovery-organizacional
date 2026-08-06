-- ============================================================
-- Discovery Organizacional - Schema Inicial
-- ============================================================

-- Enum types
CREATE TYPE campaign_status AS ENUM ('draft', 'active', 'completed', 'archived');
CREATE TYPE process_status AS ENUM ('pending', 'in_progress', 'completed');
CREATE TYPE automation_coverage AS ENUM ('low', 'medium', 'high');

-- ============================================================
-- Campaigns: campanhas de discovery por área
-- ============================================================
CREATE TABLE campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  area TEXT NOT NULL,
  description TEXT DEFAULT '',
  status campaign_status NOT NULL DEFAULT 'draft',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- Processes: processos mapeados dentro de uma campanha
-- ============================================================
CREATE TABLE processes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  area_name TEXT NOT NULL DEFAULT '',
  sub_area_name TEXT NOT NULL DEFAULT '',
  process_name TEXT NOT NULL DEFAULT '',
  interviewee_name TEXT NOT NULL DEFAULT '',
  interviewee_contact TEXT NOT NULL DEFAULT '',
  manager_name TEXT NOT NULL DEFAULT '',
  manager_contact TEXT NOT NULL DEFAULT '',
  status process_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_processes_campaign ON processes(campaign_id);

-- ============================================================
-- Responses: respostas individuais do questionário
-- ============================================================
CREATE TABLE responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  process_id UUID NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  question_number INTEGER NOT NULL,
  category TEXT,
  question_key TEXT NOT NULL,
  answer TEXT NOT NULL DEFAULT '',
  score SMALLINT CHECK (score IS NULL OR (score >= 1 AND score <= 5)),
  observations TEXT,
  ai_suggested_score SMALLINT CHECK (ai_suggested_score IS NULL OR (ai_suggested_score >= 1 AND ai_suggested_score <= 5)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(process_id, question_number)
);

CREATE INDEX idx_responses_process ON responses(process_id);

-- ============================================================
-- Scores: scores calculados por processo
-- ============================================================
CREATE TABLE scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  process_id UUID NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  stability_score NUMERIC(5,3) NOT NULL DEFAULT 0,
  data_complexity_score NUMERIC(5,3) NOT NULL DEFAULT 0,
  info_quality_score NUMERIC(5,3) NOT NULL DEFAULT 0,
  bottleneck_score NUMERIC(5,3) NOT NULL DEFAULT 0,
  technology_score NUMERIC(5,3) NOT NULL DEFAULT 0,
  frequency_score NUMERIC(5,3) NOT NULL DEFAULT 0,
  automation_potential NUMERIC(5,3) NOT NULL DEFAULT 0,
  automation_coverage automation_coverage NOT NULL DEFAULT 'low',
  fte_weekly NUMERIC(12,6) NOT NULL DEFAULT 0,
  fte_annual NUMERIC(12,6) NOT NULL DEFAULT 0,
  roi_annual NUMERIC(14,2),
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(process_id)
);

CREATE INDEX idx_scores_process ON scores(process_id);

-- ============================================================
-- Documents: PDFs e arquivos enviados
-- ============================================================
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  process_id UUID NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  extracted_text TEXT,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_documents_process ON documents(process_id);

-- ============================================================
-- Chat History: histórico de mensagens do chat por processo
-- ============================================================
CREATE TABLE chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  process_id UUID NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_chat_messages_process ON chat_messages(process_id);
CREATE INDEX idx_chat_messages_created ON chat_messages(process_id, created_at);

-- ============================================================
-- Trigger: atualizar updated_at automaticamente
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER campaigns_updated_at
  BEFORE UPDATE ON campaigns
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER processes_updated_at
  BEFORE UPDATE ON processes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- Row Level Security (RLS)
-- ============================================================
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE processes ENABLE ROW LEVEL SECURITY;
ALTER TABLE responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;

-- Políticas permissivas para o MVP (autenticado pode tudo)
-- Em produção, restringir por created_by / organização
CREATE POLICY "Authenticated users can do everything on campaigns"
  ON campaigns FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users can do everything on processes"
  ON processes FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users can do everything on responses"
  ON responses FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users can do everything on scores"
  ON scores FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users can do everything on documents"
  ON documents FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users can do everything on chat_messages"
  ON chat_messages FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

-- Política para acesso anônimo (links de entrevista sem login)
CREATE POLICY "Anon can insert and read processes"
  ON processes FOR ALL TO anon
  USING (true) WITH CHECK (true);

CREATE POLICY "Anon can insert and read responses"
  ON responses FOR ALL TO anon
  USING (true) WITH CHECK (true);

CREATE POLICY "Anon can insert and read chat_messages"
  ON chat_messages FOR ALL TO anon
  USING (true) WITH CHECK (true);

CREATE POLICY "Anon can read campaigns"
  ON campaigns FOR SELECT TO anon
  USING (true);

CREATE POLICY "Anon can insert and read scores"
  ON scores FOR ALL TO anon
  USING (true) WITH CHECK (true);

CREATE POLICY "Anon can insert and read documents"
  ON documents FOR ALL TO anon
  USING (true) WITH CHECK (true);

-- ============================================================
-- Storage bucket para PDFs
-- ============================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Authenticated users can upload documents"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'documents');

CREATE POLICY "Authenticated users can read documents"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'documents');

CREATE POLICY "Anon can upload documents"
  ON storage.objects FOR INSERT TO anon
  WITH CHECK (bucket_id = 'documents');

CREATE POLICY "Anon can read documents"
  ON storage.objects FOR SELECT TO anon
  USING (bucket_id = 'documents');
