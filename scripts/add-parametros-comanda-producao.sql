-- Adicionar colunas usa_comanda e usa_producao na tabela parametros_compartilhamento
-- Data: 2026-03-18

-- Adicionar coluna usa_comanda (habilita comanda Alt+C no PDV)
ALTER TABLE parametros_compartilhamento 
ADD COLUMN IF NOT EXISTS usa_comanda BOOLEAN DEFAULT false;

-- Adicionar coluna usa_producao (mostra card Producao no menu)
ALTER TABLE parametros_compartilhamento 
ADD COLUMN IF NOT EXISTS usa_producao BOOLEAN DEFAULT false;

-- Comentarios
COMMENT ON COLUMN parametros_compartilhamento.usa_comanda IS 'Se TRUE, habilita o sistema de comandas (Alt+C) no PDV';
COMMENT ON COLUMN parametros_compartilhamento.usa_producao IS 'Se TRUE, mostra o card de Producao no menu principal';
