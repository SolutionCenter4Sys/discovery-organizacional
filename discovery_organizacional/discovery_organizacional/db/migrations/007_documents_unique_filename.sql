-- Garante unicidade por (process_id, file_name) para permitir upsert
-- sem duplicar o mesmo arquivo no mesmo processo.
ALTER TABLE documents
  ADD CONSTRAINT uq_documents_process_filename UNIQUE (process_id, file_name);
