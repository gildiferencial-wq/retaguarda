-- Tabela para armazenar fotos das etapas de produção
-- As fotos podem ser anexadas no cadastro de etapas (modelo) ou nas ordens específicas

CREATE TABLE IF NOT EXISTS producao_etapas_fotos (
  id BIGSERIAL PRIMARY KEY,
  empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  
  -- Referência: pode ser uma etapa do cadastro (modelo) ou uma etapa de ordem específica
  etapa_producao_id UUID REFERENCES producao_etapas(id) ON DELETE CASCADE,
  ordem_etapa_id UUID REFERENCES ordens_producao_etapas(id) ON DELETE CASCADE,
  
  -- Dados da foto
  url TEXT NOT NULL,
  nome_arquivo TEXT,
  legenda TEXT,
  tamanho_bytes INTEGER,
  tipo_mime TEXT,
  
  -- Metadados
  ordem_exibicao INTEGER DEFAULT 1,
  criado_por UUID REFERENCES operadores(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Garantir que pelo menos uma referência existe
  CONSTRAINT chk_referencia CHECK (
    etapa_producao_id IS NOT NULL OR ordem_etapa_id IS NOT NULL
  )
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_etapas_fotos_empresa ON producao_etapas_fotos(empresa_id);
CREATE INDEX IF NOT EXISTS idx_etapas_fotos_etapa ON producao_etapas_fotos(etapa_producao_id);
CREATE INDEX IF NOT EXISTS idx_etapas_fotos_ordem_etapa ON producao_etapas_fotos(ordem_etapa_id);

-- Trigger para updated_at
CREATE OR REPLACE FUNCTION update_producao_etapas_fotos_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_producao_etapas_fotos_updated_at ON producao_etapas_fotos;
CREATE TRIGGER trg_producao_etapas_fotos_updated_at
  BEFORE UPDATE ON producao_etapas_fotos
  FOR EACH ROW
  EXECUTE FUNCTION update_producao_etapas_fotos_updated_at();

-- RLS Policy
ALTER TABLE producao_etapas_fotos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Permitir acesso producao_etapas_fotos" ON producao_etapas_fotos
  FOR ALL USING (true) WITH CHECK (true);

-- Comentários
COMMENT ON TABLE producao_etapas_fotos IS 'Fotos de referência para etapas de produção';
COMMENT ON COLUMN producao_etapas_fotos.etapa_producao_id IS 'Referência à etapa do cadastro (modelo)';
COMMENT ON COLUMN producao_etapas_fotos.ordem_etapa_id IS 'Referência à etapa de uma ordem específica';
COMMENT ON COLUMN producao_etapas_fotos.legenda IS 'Descrição da foto para facilitar identificação';
