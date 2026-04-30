-- Tabela de mapeamento CFOP -> Dados Fiscais
-- Quando uma nota de entrada tem um CFOP, o sistema vai atualizar
-- os dados fiscais do produto com base neste mapeamento

CREATE TABLE IF NOT EXISTS cfop_fiscal_mapping (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID REFERENCES empresas(id) ON DELETE CASCADE,
  cfop_entrada_codigo VARCHAR(10) NOT NULL,
  cfop_saida_id UUID REFERENCES cfop(id),
  cst_icms_id UUID REFERENCES cst_icms(id),
  cst_pis_id UUID REFERENCES cst_pis(id),
  cst_cofins_id UUID REFERENCES cst_cofins(id),
  aliquota_icms NUMERIC(5,2) DEFAULT 0,
  descricao TEXT,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(empresa_id, cfop_entrada_codigo)
);

-- Habilitar RLS
ALTER TABLE cfop_fiscal_mapping ENABLE ROW LEVEL SECURITY;

-- Política de acesso
CREATE POLICY "Acesso cfop_fiscal_mapping" ON cfop_fiscal_mapping
FOR ALL USING (true);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_cfop_fiscal_mapping_empresa ON cfop_fiscal_mapping(empresa_id);
CREATE INDEX IF NOT EXISTS idx_cfop_fiscal_mapping_cfop ON cfop_fiscal_mapping(cfop_entrada_codigo);

-- Comentários
COMMENT ON TABLE cfop_fiscal_mapping IS 'Mapeamento de CFOP de entrada para dados fiscais a serem aplicados nos produtos';
COMMENT ON COLUMN cfop_fiscal_mapping.cfop_entrada_codigo IS 'Código CFOP da nota de entrada (ex: 5405, 5101)';
COMMENT ON COLUMN cfop_fiscal_mapping.cfop_saida_id IS 'CFOP de saída a ser aplicado no produto';
COMMENT ON COLUMN cfop_fiscal_mapping.aliquota_icms IS 'Alíquota ICMS (0 = Substituição Tributária)';
