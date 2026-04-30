-- Adicionar campo para destino do crédito nas formas de pagamento
ALTER TABLE formas_pagamento 
ADD COLUMN IF NOT EXISTS destino_banco_id uuid REFERENCES locais_cobranca(id);

-- Adicionar campo para identificar o tipo de recebimento para fechamento
ALTER TABLE formas_pagamento 
ADD COLUMN IF NOT EXISTS tipo_recebimento VARCHAR(50) DEFAULT 'DINHEIRO';
-- Tipos: DINHEIRO, CARTAO_DEBITO, CARTAO_CREDITO, PIX, CONTRA_VALE, OUTROS

-- Criar tabela para armazenar os valores informados no fechamento de caixa
CREATE TABLE IF NOT EXISTS caixas_fechamentos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  caixa_id UUID NOT NULL REFERENCES caixas(id),
  movimento_caixa_id UUID REFERENCES movimentos_caixa(id),
  operador_id UUID NOT NULL REFERENCES operadores(id),
  empresa_id UUID NOT NULL REFERENCES empresas(id),
  filial_id UUID REFERENCES filiais(id),
  
  -- Valores informados pelo operador
  valor_caixa_inicial NUMERIC(15,2) DEFAULT 0,
  valor_dinheiro_informado NUMERIC(15,2) DEFAULT 0,
  valor_debito_informado NUMERIC(15,2) DEFAULT 0,
  valor_credito_informado NUMERIC(15,2) DEFAULT 0,
  valor_pix_informado NUMERIC(15,2) DEFAULT 0,
  valor_contra_vale_informado NUMERIC(15,2) DEFAULT 0,
  
  -- Valores do sistema (calculados)
  valor_dinheiro_sistema NUMERIC(15,2) DEFAULT 0,
  valor_debito_sistema NUMERIC(15,2) DEFAULT 0,
  valor_credito_sistema NUMERIC(15,2) DEFAULT 0,
  valor_pix_sistema NUMERIC(15,2) DEFAULT 0,
  valor_contra_vale_sistema NUMERIC(15,2) DEFAULT 0,
  
  -- Diferenças
  diferenca_dinheiro NUMERIC(15,2) DEFAULT 0,
  diferenca_debito NUMERIC(15,2) DEFAULT 0,
  diferenca_credito NUMERIC(15,2) DEFAULT 0,
  diferenca_pix NUMERIC(15,2) DEFAULT 0,
  diferenca_contra_vale NUMERIC(15,2) DEFAULT 0,
  
  -- Total de sangrias
  valor_sangrias NUMERIC(15,2) DEFAULT 0,
  
  -- Status
  status VARCHAR(20) DEFAULT 'PENDENTE', -- PENDENTE, CONFERIDO, FECHADO
  
  data_fechamento TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
);

-- Index
CREATE INDEX IF NOT EXISTS idx_caixas_fechamentos_caixa ON caixas_fechamentos(caixa_id);
CREATE INDEX IF NOT EXISTS idx_caixas_fechamentos_empresa ON caixas_fechamentos(empresa_id);

-- RLS
ALTER TABLE caixas_fechamentos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Caixas fechamentos: acesso total" ON caixas_fechamentos;
CREATE POLICY "Caixas fechamentos: acesso total" ON caixas_fechamentos FOR ALL USING (true);

-- Adicionar coluna para vincular pagamento ao fechamento corrigido
ALTER TABLE vendas_pagamentos 
ADD COLUMN IF NOT EXISTS forma_pagamento_corrigida_id UUID REFERENCES formas_pagamento(id),
ADD COLUMN IF NOT EXISTS corrigido_em TIMESTAMP WITHOUT TIME ZONE,
ADD COLUMN IF NOT EXISTS corrigido_por UUID REFERENCES operadores(id);
