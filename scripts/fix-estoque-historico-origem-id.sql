-- Adicionar coluna origem_id_texto para armazenar IDs de tabelas bigint (como nfe_entrada)
-- O campo origem_id (uuid) será usado para tabelas que usam uuid
-- O campo origem_id_texto (text) será usado para tabelas que usam bigint

-- Verificar se a coluna já existe antes de adicionar
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'estoque_historico' 
        AND column_name = 'origem_id_texto'
    ) THEN
        ALTER TABLE estoque_historico ADD COLUMN origem_id_texto text;
    END IF;
END $$;

-- Criar índice para busca por origem_id_texto
CREATE INDEX IF NOT EXISTS idx_estoque_historico_origem_id_texto ON estoque_historico(origem_id_texto);

-- Criar índice composto para buscar por origem + origem_id_texto
CREATE INDEX IF NOT EXISTS idx_estoque_historico_origem_texto ON estoque_historico(origem, origem_id_texto);
