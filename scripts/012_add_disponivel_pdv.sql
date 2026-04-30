-- Adicionar campo para controlar quais produtos estão disponíveis no PDV
ALTER TABLE produtos
ADD COLUMN IF NOT EXISTS disponivel_pdv BOOLEAN DEFAULT true;

-- Criar índice para melhor performance na consulta
CREATE INDEX IF NOT EXISTS idx_produtos_disponivel_pdv ON produtos(disponivel_pdv);

-- Comentário na coluna
COMMENT ON COLUMN produtos.disponivel_pdv IS 'Indica se o produto está disponível para venda no PDV';
