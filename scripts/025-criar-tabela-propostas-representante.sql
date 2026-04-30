-- Tabela para propostas de pedidos enviadas aos clientes
-- O representante cria uma proposta, envia por WhatsApp
-- O cliente visualiza, seleciona os itens desejados e assina
-- A proposta retorna como pedido pendente para o representante

CREATE TABLE IF NOT EXISTS propostas_representante (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  representante_id INTEGER NOT NULL REFERENCES representantes(id) ON DELETE CASCADE,
  cliente_id UUID NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
  
  -- Dados da proposta
  numero_proposta SERIAL,
  titulo VARCHAR(255),
  mensagem_personalizada TEXT,
  
  -- Status do fluxo
  -- rascunho -> enviada -> visualizada -> assinada -> convertida
  status VARCHAR(50) DEFAULT 'rascunho',
  
  -- Valores
  valor_total DECIMAL(15,2) DEFAULT 0,
  valor_selecionado DECIMAL(15,2) DEFAULT 0, -- valor dos itens marcados pelo cliente
  
  -- Datas do fluxo
  data_criacao TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  data_envio TIMESTAMP WITH TIME ZONE,
  data_visualizacao TIMESTAMP WITH TIME ZONE,
  data_assinatura TIMESTAMP WITH TIME ZONE,
  data_conversao TIMESTAMP WITH TIME ZONE,
  
  -- Dados da assinatura do cliente
  nome_assinatura VARCHAR(255),
  ip_assinatura VARCHAR(50),
  user_agent_assinatura TEXT,
  
  -- Token unico para acesso externo (link enviado por WhatsApp)
  token_acesso UUID DEFAULT gen_random_uuid() UNIQUE,
  
  -- Validade da proposta
  validade_dias INTEGER DEFAULT 7,
  data_validade TIMESTAMP WITH TIME ZONE,
  
  -- Condicoes comerciais
  condicao_pagamento_id UUID REFERENCES condicoes_pagamento(id),
  observacoes TEXT,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Itens da proposta
CREATE TABLE IF NOT EXISTS propostas_representante_itens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proposta_id UUID NOT NULL REFERENCES propostas_representante(id) ON DELETE CASCADE,
  produto_id UUID NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
  
  -- Dados do produto no momento da proposta
  descricao VARCHAR(255),
  codigo VARCHAR(50),
  unidade VARCHAR(10),
  
  -- Valores
  quantidade DECIMAL(15,3) DEFAULT 1,
  preco_unitario DECIMAL(15,2),
  desconto_percentual DECIMAL(5,2) DEFAULT 0,
  preco_total DECIMAL(15,2),
  
  -- Selecionado pelo cliente (checklist)
  selecionado BOOLEAN DEFAULT false,
  quantidade_selecionada DECIMAL(15,3) DEFAULT 0,
  
  -- Ordem de exibicao
  ordem INTEGER DEFAULT 0,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices para performance
CREATE INDEX IF NOT EXISTS idx_propostas_representante_empresa ON propostas_representante(empresa_id);
CREATE INDEX IF NOT EXISTS idx_propostas_representante_representante ON propostas_representante(representante_id);
CREATE INDEX IF NOT EXISTS idx_propostas_representante_cliente ON propostas_representante(cliente_id);
CREATE INDEX IF NOT EXISTS idx_propostas_representante_status ON propostas_representante(status);
CREATE INDEX IF NOT EXISTS idx_propostas_representante_token ON propostas_representante(token_acesso);
CREATE INDEX IF NOT EXISTS idx_propostas_itens_proposta ON propostas_representante_itens(proposta_id);

-- RLS
ALTER TABLE propostas_representante ENABLE ROW LEVEL SECURITY;
ALTER TABLE propostas_representante_itens ENABLE ROW LEVEL SECURITY;

-- Politica: usuarios autenticados podem ver propostas da sua empresa
CREATE POLICY "propostas_select_empresa" ON propostas_representante
  FOR SELECT USING (
    empresa_id IN (
      SELECT empresa_id FROM usuarios_sistema WHERE id = auth.uid()
      UNION
      SELECT empresa_id FROM company_users WHERE user_id = auth.uid()
    )
  );

-- Politica: acesso publico via token (para o cliente visualizar)
CREATE POLICY "propostas_select_token" ON propostas_representante
  FOR SELECT USING (true);

CREATE POLICY "propostas_update_token" ON propostas_representante
  FOR UPDATE USING (true);

-- Politica: usuarios autenticados podem inserir/atualizar propostas da sua empresa
CREATE POLICY "propostas_insert_empresa" ON propostas_representante
  FOR INSERT WITH CHECK (
    empresa_id IN (
      SELECT empresa_id FROM usuarios_sistema WHERE id = auth.uid()
      UNION
      SELECT empresa_id FROM company_users WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "propostas_update_empresa" ON propostas_representante
  FOR UPDATE USING (
    empresa_id IN (
      SELECT empresa_id FROM usuarios_sistema WHERE id = auth.uid()
      UNION
      SELECT empresa_id FROM company_users WHERE user_id = auth.uid()
    )
  );

-- Politicas para itens
CREATE POLICY "propostas_itens_select" ON propostas_representante_itens
  FOR SELECT USING (true);

CREATE POLICY "propostas_itens_insert" ON propostas_representante_itens
  FOR INSERT WITH CHECK (true);

CREATE POLICY "propostas_itens_update" ON propostas_representante_itens
  FOR UPDATE USING (true);

CREATE POLICY "propostas_itens_delete" ON propostas_representante_itens
  FOR DELETE USING (true);
