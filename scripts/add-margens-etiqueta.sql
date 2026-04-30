-- Adicionar campos de margem esquerda e direita na tabela modelos_etiqueta
ALTER TABLE modelos_etiqueta 
ADD COLUMN IF NOT EXISTS margem_esquerda_mm numeric(10,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS margem_direita_mm numeric(10,2) DEFAULT 0;
