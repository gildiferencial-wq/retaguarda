-- Tabela de configuracoes do PDV por empresa
CREATE TABLE IF NOT EXISTS configuracoes_pdv (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  impressora_nome TEXT,
  logo_url TEXT,
  abrir_gaveta_antes_impressao BOOLEAN DEFAULT true,
  imprimir_logo_cupom BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(empresa_id)
);

-- Index
CREATE INDEX IF NOT EXISTS idx_configuracoes_pdv_empresa ON configuracoes_pdv(empresa_id);

-- RLS
ALTER TABLE configuracoes_pdv ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuarios podem ver configuracoes da propria empresa" ON configuracoes_pdv
  FOR ALL USING (true);
