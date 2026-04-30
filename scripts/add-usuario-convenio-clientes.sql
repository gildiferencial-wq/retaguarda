-- Adicionar campo usuario_convenio na tabela clientes
ALTER TABLE clientes 
ADD COLUMN IF NOT EXISTS usuario_convenio boolean DEFAULT true;

-- Marcar todos os clientes existentes como usuario de convenio (conforme solicitado)
UPDATE clientes SET usuario_convenio = true WHERE usuario_convenio IS NULL;

-- Criar indice para facilitar busca
CREATE INDEX IF NOT EXISTS idx_clientes_usuario_convenio ON clientes(empresa_id, usuario_convenio) WHERE usuario_convenio = true;

-- Comentario
COMMENT ON COLUMN clientes.usuario_convenio IS 'Indica se o cliente pode usar forma de pagamento convenio no PDV';
