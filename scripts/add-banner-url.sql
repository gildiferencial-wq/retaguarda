-- Adicionar campo banner_url na tabela empresas
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS banner_url text;
