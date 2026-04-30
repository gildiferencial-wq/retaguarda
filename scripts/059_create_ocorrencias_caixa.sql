-- Criar tabela de ocorrências do caixa
CREATE TABLE IF NOT EXISTS ocorrencias_caixa (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  caixa_id UUID REFERENCES caixas(id),
  operador_id UUID REFERENCES operadores(id),
  empresa_id UUID REFERENCES empresas(id),
  filial_id UUID REFERENCES filiais(id),
  tipo VARCHAR(50) NOT NULL, -- DIVERGENCIA_ABERTURA, DIVERGENCIA_FECHAMENTO, etc
  descricao TEXT,
  valor_esperado DECIMAL(15,2),
  valor_informado DECIMAL(15,2),
  diferenca DECIMAL(15,2),
  data_ocorrencia TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  resolvida BOOLEAN DEFAULT FALSE,
  data_resolucao TIMESTAMP WITH TIME ZONE,
  resolvida_por UUID REFERENCES operadores(id),
  observacao_resolucao TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_ocorrencias_caixa_caixa_id ON ocorrencias_caixa(caixa_id);
CREATE INDEX IF NOT EXISTS idx_ocorrencias_caixa_empresa_id ON ocorrencias_caixa(empresa_id);
CREATE INDEX IF NOT EXISTS idx_ocorrencias_caixa_filial_id ON ocorrencias_caixa(filial_id);
CREATE INDEX IF NOT EXISTS idx_ocorrencias_caixa_data ON ocorrencias_caixa(data_ocorrencia);
CREATE INDEX IF NOT EXISTS idx_ocorrencias_caixa_resolvida ON ocorrencias_caixa(resolvida);
