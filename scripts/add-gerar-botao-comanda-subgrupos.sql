-- Adicionar campo para gerar botao na tela de comanda
ALTER TABLE subgrupos
ADD COLUMN IF NOT EXISTS gerar_botao_comanda BOOLEAN DEFAULT FALSE;

-- Adicionar campo de cor para o botao (opcional)
ALTER TABLE subgrupos
ADD COLUMN IF NOT EXISTS cor_botao_comanda VARCHAR(20) DEFAULT '#3B82F6';

-- Comentarios
COMMENT ON COLUMN subgrupos.gerar_botao_comanda IS 'Se TRUE, gera um botao na tela de Comandas Touch';
COMMENT ON COLUMN subgrupos.cor_botao_comanda IS 'Cor do botao na tela de Comandas (hex)';
