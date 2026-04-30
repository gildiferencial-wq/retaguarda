-- Adicionar campos de custo real na tabela produtos
ALTER TABLE produtos ADD COLUMN IF NOT EXISTS custo_embalagem NUMERIC(12,4) DEFAULT 0;
ALTER TABLE produtos ADD COLUMN IF NOT EXISTS custo_unitario_compra NUMERIC(12,4) DEFAULT 0;
ALTER TABLE produtos ADD COLUMN IF NOT EXISTS custo_ipi NUMERIC(12,4) DEFAULT 0;
ALTER TABLE produtos ADD COLUMN IF NOT EXISTS custo_pis NUMERIC(12,4) DEFAULT 0;
ALTER TABLE produtos ADD COLUMN IF NOT EXISTS custo_cofins NUMERIC(12,4) DEFAULT 0;
ALTER TABLE produtos ADD COLUMN IF NOT EXISTS custo_icms_st NUMERIC(12,4) DEFAULT 0;
ALTER TABLE produtos ADD COLUMN IF NOT EXISTS custo_difal NUMERIC(12,4) DEFAULT 0;
ALTER TABLE produtos ADD COLUMN IF NOT EXISTS custo_frete NUMERIC(12,4) DEFAULT 0;
ALTER TABLE produtos ADD COLUMN IF NOT EXISTS custo_outros NUMERIC(12,4) DEFAULT 0;
ALTER TABLE produtos ADD COLUMN IF NOT EXISTS custo_operacional NUMERIC(12,4) DEFAULT 0;
ALTER TABLE produtos ADD COLUMN IF NOT EXISTS custo_final NUMERIC(12,4) DEFAULT 0;

-- Adicionar campo custo_operacional na tabela empresas (percentual)
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS custo_operacional NUMERIC(5,2) DEFAULT 0;

-- Adicionar campos de frete e outros acréscimos na nfe_entrada
ALTER TABLE nfe_entrada ADD COLUMN IF NOT EXISTS valor_outros NUMERIC(12,2) DEFAULT 0;
ALTER TABLE nfe_entrada ADD COLUMN IF NOT EXISTS valor_seguro NUMERIC(12,2) DEFAULT 0;

-- Adicionar campo custo_final nas vendas_itens para registrar o custo real no momento da venda
ALTER TABLE vendas_itens ADD COLUMN IF NOT EXISTS custo_unitario NUMERIC(12,4) DEFAULT 0;
ALTER TABLE vendas_itens ADD COLUMN IF NOT EXISTS custo_final NUMERIC(12,4) DEFAULT 0;

-- Comentários explicativos
COMMENT ON COLUMN produtos.custo_embalagem IS 'Custo por embalagem de compra';
COMMENT ON COLUMN produtos.custo_unitario_compra IS 'Preco unitario de compra (ultima NF)';
COMMENT ON COLUMN produtos.custo_ipi IS 'Valor do IPI rateado por unidade';
COMMENT ON COLUMN produtos.custo_pis IS 'Valor do PIS a recuperar (Lucro Real/Presumido)';
COMMENT ON COLUMN produtos.custo_cofins IS 'Valor do COFINS a recuperar (Lucro Real/Presumido)';
COMMENT ON COLUMN produtos.custo_icms_st IS 'Valor do ICMS ST por unidade';
COMMENT ON COLUMN produtos.custo_difal IS 'Diferenca de ICMS interestadual por unidade';
COMMENT ON COLUMN produtos.custo_frete IS 'Frete rateado por unidade';
COMMENT ON COLUMN produtos.custo_outros IS 'Outros acrescimos rateados (taxas, seguros)';
COMMENT ON COLUMN produtos.custo_operacional IS 'Custo operacional aplicado (% da empresa)';
COMMENT ON COLUMN produtos.custo_final IS 'Custo total real = custo_compra + ipi + icms_st + difal + frete + outros + operacional';
COMMENT ON COLUMN empresas.custo_operacional IS 'Percentual de custo operacional a aplicar sobre o custo de compra dos produtos';
COMMENT ON COLUMN vendas_itens.custo_final IS 'Custo final do produto no momento da venda para calculo de lucro real';
