-- Adicionar campo padding_interno_mm na tabela modelos_etiqueta
ALTER TABLE modelos_etiqueta ADD COLUMN IF NOT EXISTS padding_interno_mm DECIMAL(10,2) DEFAULT 0;
