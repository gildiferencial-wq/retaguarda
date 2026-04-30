-- Fix: Adicionar campo custo_operacional na tabela empresas (se ainda não existir)
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS custo_operacional NUMERIC(5,2) DEFAULT 0;
COMMENT ON COLUMN empresas.custo_operacional IS 'Percentual de custo operacional a aplicar sobre o custo de compra dos produtos';
