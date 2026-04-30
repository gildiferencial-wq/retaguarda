-- Adicionar coluna subgrupo_id na tabela produtos
ALTER TABLE produtos ADD COLUMN IF NOT EXISTS subgrupo_id bigint REFERENCES subgrupos(id);

-- Criar indice para performance
CREATE INDEX IF NOT EXISTS idx_produtos_subgrupo_id ON produtos(subgrupo_id);
