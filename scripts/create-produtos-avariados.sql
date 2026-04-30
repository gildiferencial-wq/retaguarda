-- Tabela para produtos recebidos em troca que NAO estao em condicao de revenda
CREATE TABLE IF NOT EXISTS produtos_avariados (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id uuid REFERENCES empresas(id),
  filial_id uuid REFERENCES filiais(id),
  produto_id uuid REFERENCES produtos(id),
  codigo text,
  descricao text,
  quantidade numeric(10,3) DEFAULT 1,
  preco_unitario numeric(10,2) DEFAULT 0,
  motivo text DEFAULT 'TROCA_DANIFICADO',
  observacao text,
  operador text,
  venda_id uuid,
  status text DEFAULT 'PENDENTE',
  created_at timestamptz DEFAULT now()
);

-- Index para consultas
CREATE INDEX IF NOT EXISTS idx_produtos_avariados_empresa ON produtos_avariados(empresa_id);
CREATE INDEX IF NOT EXISTS idx_produtos_avariados_status ON produtos_avariados(status);
