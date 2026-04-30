-- Tabela para registrar o DIFAL (Diferencial de Alíquotas) a ser recolhido
-- Registra a diferença de ICMS entre estados para recolhimento mensal

CREATE TABLE IF NOT EXISTS difal_recolhimento (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID NOT NULL REFERENCES empresas(id),
  filial_id UUID REFERENCES filiais(id),
  
  -- Dados da nota de entrada
  nfe_entrada_id UUID,
  chave_nfe VARCHAR(44),
  numero_nfe VARCHAR(20),
  fornecedor_nome TEXT,
  uf_origem VARCHAR(2),
  
  -- Dados do produto
  produto_id UUID REFERENCES produtos(id),
  produto_codigo VARCHAR(50),
  produto_descricao TEXT,
  ncm VARCHAR(10),
  
  -- Valores para cálculo do DIFAL
  valor_produto DECIMAL(15,2) NOT NULL DEFAULT 0,
  aliquota_origem DECIMAL(5,2) NOT NULL DEFAULT 0,  -- Ex: 4%, 7%, 12%
  aliquota_destino DECIMAL(5,2) NOT NULL DEFAULT 18, -- Ex: 18%
  valor_icms_origem DECIMAL(15,2) NOT NULL DEFAULT 0,
  valor_icms_destino DECIMAL(15,2) NOT NULL DEFAULT 0,
  valor_difal DECIMAL(15,2) NOT NULL DEFAULT 0,  -- Diferença a recolher
  
  -- Controle de recolhimento
  competencia VARCHAR(7),  -- YYYY-MM (mês de recolhimento)
  data_entrada DATE,
  data_vencimento DATE,  -- Dia 15 do mês seguinte
  situacao VARCHAR(20) DEFAULT 'PENDENTE',  -- PENDENTE, RECOLHIDO
  data_recolhimento DATE,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices para consultas
CREATE INDEX IF NOT EXISTS idx_difal_empresa ON difal_recolhimento(empresa_id);
CREATE INDEX IF NOT EXISTS idx_difal_competencia ON difal_recolhimento(empresa_id, competencia);
CREATE INDEX IF NOT EXISTS idx_difal_situacao ON difal_recolhimento(empresa_id, situacao);
CREATE INDEX IF NOT EXISTS idx_difal_nfe ON difal_recolhimento(nfe_entrada_id);

-- RLS
ALTER TABLE difal_recolhimento ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuarios veem DIFAL da sua empresa" ON difal_recolhimento
  FOR ALL USING (
    empresa_id IN (SELECT empresa_id FROM company_users WHERE user_id = auth.uid())
  );
