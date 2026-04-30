-- Adicionar campos gerar_romaneio e custo_mao_obra na tabela producao_etapas
ALTER TABLE producao_etapas 
ADD COLUMN IF NOT EXISTS gerar_romaneio boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS custo_mao_obra numeric DEFAULT 0;
