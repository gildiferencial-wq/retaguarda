-- Fase 2: Conferencia de Estoque + Requisicoes de Debito

-- Tabela de conferencias de estoque
CREATE TABLE IF NOT EXISTS conferencias_estoque (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id uuid REFERENCES empresas(id),
  filial_id uuid REFERENCES filiais(id),
  tipo_movimentacao_id bigint REFERENCES tipos_movimentacao(id),
  nome_conferencia text NOT NULL,
  status text DEFAULT 'EM_ANDAMENTO' CHECK (status IN ('EM_ANDAMENTO', 'FINALIZADA', 'CANCELADA')),
  data_inicio timestamptz DEFAULT now(),
  data_fim timestamptz,
  operador_id uuid,
  operador_nome text,
  total_itens_conferidos integer DEFAULT 0,
  total_divergencias integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Itens conferidos
CREATE TABLE IF NOT EXISTS conferencias_estoque_itens (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  conferencia_id uuid REFERENCES conferencias_estoque(id) ON DELETE CASCADE,
  produto_id uuid REFERENCES produtos(id),
  produto_codigo text,
  produto_descricao text,
  codigo_barras text,
  estoque_sistema numeric(10,2) DEFAULT 0,
  quantidade_conferida numeric(10,2) DEFAULT 0,
  diferenca numeric(10,2) DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- Requisicoes de debito (geradas apos conferencia)
CREATE TABLE IF NOT EXISTS requisicoes_debito (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id uuid REFERENCES empresas(id),
  filial_id uuid REFERENCES filiais(id),
  conferencia_id uuid REFERENCES conferencias_estoque(id),
  numero_requisicao serial,
  data_requisicao timestamptz DEFAULT now(),
  status text DEFAULT 'PENDENTE' CHECK (status IN ('PENDENTE', 'APROVADA', 'CANCELADA')),
  responsavel_nome text,
  total_itens integer DEFAULT 0,
  valor_total_debito numeric(12,2) DEFAULT 0,
  observacao text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Itens da requisicao de debito
CREATE TABLE IF NOT EXISTS requisicoes_debito_itens (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  requisicao_id uuid REFERENCES requisicoes_debito(id) ON DELETE CASCADE,
  produto_id uuid REFERENCES produtos(id),
  produto_codigo text,
  produto_descricao text,
  estoque_sistema numeric(10,2) DEFAULT 0,
  quantidade_conferida numeric(10,2) DEFAULT 0,
  diferenca numeric(10,2) DEFAULT 0,
  custo_unitario numeric(10,2) DEFAULT 0,
  valor_debito numeric(12,2) DEFAULT 0
);

-- Indices
CREATE INDEX IF NOT EXISTS idx_conferencias_empresa ON conferencias_estoque(empresa_id);
CREATE INDEX IF NOT EXISTS idx_conferencias_filial ON conferencias_estoque(filial_id);
CREATE INDEX IF NOT EXISTS idx_conferencias_status ON conferencias_estoque(status);
CREATE INDEX IF NOT EXISTS idx_conferencias_itens_conf ON conferencias_estoque_itens(conferencia_id);
CREATE INDEX IF NOT EXISTS idx_requisicoes_empresa ON requisicoes_debito(empresa_id);
CREATE INDEX IF NOT EXISTS idx_requisicoes_filial ON requisicoes_debito(filial_id);
CREATE INDEX IF NOT EXISTS idx_requisicoes_itens_req ON requisicoes_debito_itens(requisicao_id);
