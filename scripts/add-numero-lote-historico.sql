-- Adicionar campo numero_lote na tabela estoque_historico
ALTER TABLE estoque_historico ADD COLUMN IF NOT EXISTS numero_lote TEXT;

-- Adicionar campo numero_lote na tabela transferencias_filiais (para identificar o lote da transferencia)
ALTER TABLE transferencias_filiais ADD COLUMN IF NOT EXISTS numero_lote TEXT;
