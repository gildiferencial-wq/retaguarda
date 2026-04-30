-- Adicionar campos faltantes na tabela pedidos_compra existente
ALTER TABLE pedidos_compra 
  ADD COLUMN IF NOT EXISTS empresa_id uuid REFERENCES empresas(id),
  ADD COLUMN IF NOT EXISTS filial_id uuid REFERENCES filiais(id),
  ADD COLUMN IF NOT EXISTS data_previsao_entrega date,
  ADD COLUMN IF NOT EXISTS data_recebimento date,
  ADD COLUMN IF NOT EXISTS motivo_cancelamento text;

-- Adicionar campos faltantes na tabela pedidos_compra_itens existente
ALTER TABLE pedidos_compra_itens
  ADD COLUMN IF NOT EXISTS qtde_bonificacao numeric(15,3) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS desconto_percentual numeric(5,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ordem integer DEFAULT 1;

-- Indices
CREATE INDEX IF NOT EXISTS idx_pedidos_compra_empresa ON pedidos_compra(empresa_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_compra_filial ON pedidos_compra(filial_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_compra_status ON pedidos_compra(situacao);
CREATE INDEX IF NOT EXISTS idx_pedidos_compra_data ON pedidos_compra(data_pedido);
