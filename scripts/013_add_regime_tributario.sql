-- Adicionar campo regime_tributario na tabela empresas
ALTER TABLE empresas ADD COLUMN IF NOT EXISTS regime_tributario VARCHAR(30) DEFAULT 'SIMPLES_NACIONAL';

-- Atualizar regime tributário para empresas existentes
UPDATE empresas SET regime_tributario = 'SIMPLES_NACIONAL' WHERE regime_tributario IS NULL;

-- Criar tabela de regras fiscais por regime e NCM
CREATE TABLE IF NOT EXISTS regras_fiscais (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  regime_tributario VARCHAR(30) NOT NULL,
  ncm_codigo VARCHAR(8), -- Usar código do NCM ao invés de FK para evitar erro de referência
  cfop_entrada VARCHAR(4),
  cfop_saida VARCHAR(4),
  cst_icms VARCHAR(3),
  cst_pis VARCHAR(2),
  cst_cofins VARCHAR(2),
  aliquota_icms DECIMAL(5, 2) DEFAULT 0,
  aliquota_pis DECIMAL(5, 2) DEFAULT 0,
  aliquota_cofins DECIMAL(5, 2) DEFAULT 0,
  aliquota_ipi DECIMAL(5, 2) DEFAULT 0,
  origem_mercadoria VARCHAR(1) DEFAULT '0',
  observacao TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(regime_tributario, ncm_codigo) -- Constraint única para evitar duplicatas
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_regras_fiscais_regime ON regras_fiscais(regime_tributario);
CREATE INDEX IF NOT EXISTS idx_regras_fiscais_ncm ON regras_fiscais(ncm_codigo);

COMMENT ON TABLE regras_fiscais IS 'Regras de tributação automática por regime tributário e NCM';
COMMENT ON COLUMN empresas.regime_tributario IS 'Regime tributário da empresa: SIMPLES_NACIONAL, LUCRO_PRESUMIDO, LUCRO_REAL, MEI';
