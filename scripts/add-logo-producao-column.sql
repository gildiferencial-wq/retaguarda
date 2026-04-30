-- Adicionar coluna logo_producao_url na tabela empresas
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS logo_producao_url TEXT;

-- Comentário explicativo
COMMENT ON COLUMN empresas.logo_producao_url IS 'URL do logo exibido no aplicativo móvel de produção';
