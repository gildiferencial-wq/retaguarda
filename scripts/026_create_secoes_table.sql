-- Criar tabela de seções/tipos de produtos
CREATE TABLE IF NOT EXISTS secoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID REFERENCES empresas(id) ON DELETE CASCADE,
  codigo INTEGER NOT NULL,
  descricao VARCHAR(255) NOT NULL,
  ativo BOOLEAN DEFAULT true,
  ordem INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(empresa_id, codigo)
);

-- Criar índices
CREATE INDEX IF NOT EXISTS idx_secoes_empresa ON secoes(empresa_id);
CREATE INDEX IF NOT EXISTS idx_secoes_codigo ON secoes(codigo);
CREATE INDEX IF NOT EXISTS idx_secoes_ativo ON secoes(ativo);

-- Habilitar RLS
ALTER TABLE secoes ENABLE ROW LEVEL SECURITY;

-- Política de acesso total
CREATE POLICY "Seções: acesso total" ON secoes
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Inserir algumas seções de exemplo
INSERT INTO secoes (empresa_id, codigo, descricao, ordem) 
SELECT 
  e.id,
  117,
  'AMARRAS CONFECÇÕES LT 100',
  1
FROM empresas e
LIMIT 1
ON CONFLICT (empresa_id, codigo) DO NOTHING;

COMMENT ON TABLE secoes IS 'Cadastro de seções/tipos de produtos';
