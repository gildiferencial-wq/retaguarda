-- Tabela de Romaneios de Producao (servicos externos)
CREATE TABLE IF NOT EXISTS romaneios_producao (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES empresas(id),
  filial_id UUID NOT NULL REFERENCES filiais(id),
  ordem_id UUID NOT NULL REFERENCES ordens_producao(id),
  fornecedor_id BIGINT NOT NULL REFERENCES fornecedores(id),
  etapa_id UUID REFERENCES producao_etapas(id),
  etapa_nome TEXT,
  quantidade INTEGER NOT NULL DEFAULT 0,
  quantidade_recebida INTEGER DEFAULT 0,
  valor_unitario NUMERIC(15,4) DEFAULT 0,
  valor_total NUMERIC(15,4) DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PENDENTE', -- PENDENTE, PARCIAL, RECEBIDO, CANCELADO
  data_envio TIMESTAMP WITH TIME ZONE,
  data_recebimento TIMESTAMP WITH TIME ZONE,
  data_previsao TIMESTAMP WITH TIME ZONE,
  observacao TEXT,
  conta_pagar_id UUID,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Adicionar coluna sufixo na tabela ordens_producao se nao existir
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ordens_producao' AND column_name = 'sufixo') THEN
    ALTER TABLE ordens_producao ADD COLUMN sufixo TEXT;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ordens_producao' AND column_name = 'ordem_mae_id') THEN
    ALTER TABLE ordens_producao ADD COLUMN ordem_mae_id UUID REFERENCES ordens_producao(id);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ordens_producao' AND column_name = 'romaneio_id') THEN
    ALTER TABLE ordens_producao ADD COLUMN romaneio_id UUID;
  END IF;
END $$;

-- Adicionar coluna quantidade_saida na tabela ordens_producao_etapas se nao existir
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ordens_producao_etapas' AND column_name = 'quantidade_saida') THEN
    ALTER TABLE ordens_producao_etapas ADD COLUMN quantidade_saida INTEGER;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ordens_producao_etapas' AND column_name = 'ordem_etapa') THEN
    ALTER TABLE ordens_producao_etapas ADD COLUMN ordem_etapa INTEGER;
  END IF;
END $$;

-- Criar indices
CREATE INDEX IF NOT EXISTS idx_romaneios_producao_empresa ON romaneios_producao(empresa_id);
CREATE INDEX IF NOT EXISTS idx_romaneios_producao_ordem ON romaneios_producao(ordem_id);
CREATE INDEX IF NOT EXISTS idx_romaneios_producao_fornecedor ON romaneios_producao(fornecedor_id);
CREATE INDEX IF NOT EXISTS idx_romaneios_producao_status ON romaneios_producao(status);
