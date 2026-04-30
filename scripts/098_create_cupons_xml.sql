-- Tabela para armazenar XMLs de cupons para impressao via servico externo
CREATE TABLE IF NOT EXISTS cupons_xml (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  filial_id UUID REFERENCES filiais(id) ON DELETE SET NULL,
  cupom_numero INTEGER NOT NULL,
  nome_arquivo TEXT NOT NULL,
  conteudo_xml TEXT NOT NULL,
  processado BOOLEAN DEFAULT false,
  processado_em TIMESTAMPTZ,
  erro_processamento TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indices
CREATE INDEX IF NOT EXISTS idx_cupons_xml_empresa ON cupons_xml(empresa_id);
CREATE INDEX IF NOT EXISTS idx_cupons_xml_processado ON cupons_xml(processado) WHERE NOT processado;
CREATE INDEX IF NOT EXISTS idx_cupons_xml_created ON cupons_xml(created_at DESC);

-- RLS
ALTER TABLE cupons_xml ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuarios podem gerenciar cupons_xml da propria empresa" ON cupons_xml
  FOR ALL USING (true);

-- Comentarios
COMMENT ON TABLE cupons_xml IS 'Armazena XMLs de cupons para processamento por servico externo de impressao';
COMMENT ON COLUMN cupons_xml.processado IS 'Indica se o XML ja foi processado pelo servico de impressao';
COMMENT ON COLUMN cupons_xml.processado_em IS 'Data/hora em que o XML foi processado';
COMMENT ON COLUMN cupons_xml.erro_processamento IS 'Mensagem de erro caso o processamento falhe';
