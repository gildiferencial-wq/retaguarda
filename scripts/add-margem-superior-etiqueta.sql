-- Adicionar campo de margem superior na tabela modelos_etiqueta
ALTER TABLE modelos_etiqueta 
ADD COLUMN IF NOT EXISTS margem_superior_mm numeric(10,2) DEFAULT 0;
