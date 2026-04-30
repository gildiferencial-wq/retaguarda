-- Adicionar campo origem na tabela clientes para identificar a origem do cadastro
-- Valores possíveis: 'FUNCIONARIO', 'APP_ONLINE', 'SISTEMA', 'IMPORTACAO'

-- Verificar se a coluna já existe antes de adicionar
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'clientes' AND column_name = 'origem'
    ) THEN
        ALTER TABLE clientes ADD COLUMN origem VARCHAR(50) DEFAULT 'FUNCIONARIO';
    END IF;
END
$$;

-- Adicionar comentário na coluna
COMMENT ON COLUMN clientes.origem IS 'Origem do cadastro: FUNCIONARIO (cadastro interno), APP_ONLINE (cliente do app/ecommerce), SISTEMA (auto-cadastro), IMPORTACAO (importado de outro sistema)';

-- Atualizar registros existentes sem origem para FUNCIONARIO
UPDATE clientes SET origem = 'FUNCIONARIO' WHERE origem IS NULL;

-- Adicionar coluna nfe_entrada_id na tabela contas_pagar para vincular parcelas à nota fiscal
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'contas_pagar' AND column_name = 'nfe_entrada_id'
    ) THEN
        ALTER TABLE contas_pagar ADD COLUMN nfe_entrada_id BIGINT REFERENCES nfe_entrada(id);
    END IF;
END
$$;

-- Criar índice para performance
CREATE INDEX IF NOT EXISTS idx_clientes_origem ON clientes(origem);
CREATE INDEX IF NOT EXISTS idx_contas_pagar_nfe_entrada_id ON contas_pagar(nfe_entrada_id);
