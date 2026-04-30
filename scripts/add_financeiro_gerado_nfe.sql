-- Adicionar coluna financeiro_gerado na tabela nfe_entrada
ALTER TABLE nfe_entrada ADD COLUMN IF NOT EXISTS financeiro_gerado BOOLEAN DEFAULT FALSE;

-- Marcar como financeiro_gerado = true as notas que já estão LANCADA
UPDATE nfe_entrada SET financeiro_gerado = TRUE WHERE status = 'LANCADA';
