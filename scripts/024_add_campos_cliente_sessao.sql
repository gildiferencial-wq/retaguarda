-- Adicionar campos de cliente na tabela de sessões de conexão remota

DO $$ 
BEGIN
  -- Adicionar nome_cliente
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'sessoes_conexao_remota' AND column_name = 'nome_cliente'
  ) THEN
    ALTER TABLE sessoes_conexao_remota ADD COLUMN nome_cliente TEXT;
  END IF;

  -- Adicionar empresa_cliente
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'sessoes_conexao_remota' AND column_name = 'empresa_cliente'
  ) THEN
    ALTER TABLE sessoes_conexao_remota ADD COLUMN empresa_cliente TEXT;
  END IF;

  -- Adicionar telefone_cliente
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'sessoes_conexao_remota' AND column_name = 'telefone_cliente'
  ) THEN
    ALTER TABLE sessoes_conexao_remota ADD COLUMN telefone_cliente TEXT;
  END IF;

  -- Adicionar cliente_autorizou
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'sessoes_conexao_remota' AND column_name = 'cliente_autorizou'
  ) THEN
    ALTER TABLE sessoes_conexao_remota ADD COLUMN cliente_autorizou BOOLEAN DEFAULT false;
  END IF;

  -- Adicionar data_autorizacao
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'sessoes_conexao_remota' AND column_name = 'data_autorizacao'
  ) THEN
    ALTER TABLE sessoes_conexao_remota ADD COLUMN data_autorizacao TIMESTAMPTZ;
  END IF;

  -- Adicionar ip_cliente
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'sessoes_conexao_remota' AND column_name = 'ip_cliente'
  ) THEN
    ALTER TABLE sessoes_conexao_remota ADD COLUMN ip_cliente TEXT;
  END IF;

END $$;

-- Criar índice para busca rápida por código
CREATE INDEX IF NOT EXISTS idx_sessoes_codigo_acesso 
ON sessoes_conexao_remota(codigo_acesso);

SELECT 'Campos de cliente adicionados com sucesso!' as resultado;
