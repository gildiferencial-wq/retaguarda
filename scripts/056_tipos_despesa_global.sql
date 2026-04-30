-- Adicionar coluna is_global para templates de tipos de despesa visíveis para todas as empresas
ALTER TABLE tipos_despesa ADD COLUMN IF NOT EXISTS is_global BOOLEAN DEFAULT FALSE;

-- Criar índice para consultas de templates globais
CREATE INDEX IF NOT EXISTS idx_tipos_despesa_global ON tipos_despesa(is_global) WHERE is_global = TRUE;

-- Marcar os tipos de despesa da empresa "Adilson Araujo Vasconcelos" como templates globais
-- Primeiro, encontrar o ID da empresa pelo nome (parcial)
UPDATE tipos_despesa 
SET is_global = TRUE 
WHERE empresa_id IN (
  SELECT id FROM empresas 
  WHERE razao_social ILIKE '%Adilson Araujo Vasconcelos%'
    OR nome_fantasia ILIKE '%Adilson Araujo Vasconcelos%'
);
