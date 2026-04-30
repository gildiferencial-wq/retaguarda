-- Tabela para fila de impressão
-- O PDV salva os cupons aqui e o PrintService busca e imprime

CREATE TABLE IF NOT EXISTS fila_impressao (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES empresas(id),
  filial_id UUID REFERENCES filiais(id),
  caixa_id UUID REFERENCES caixas(id),
  venda_id UUID REFERENCES vendas(id),
  
  -- Dados do cupom
  tipo VARCHAR(50) NOT NULL DEFAULT 'cupom', -- cupom, nfce, relatorio, etiqueta
  conteudo_html TEXT, -- HTML do cupom para impressão
  conteudo_texto TEXT, -- Texto puro ESC/POS
  dados_json JSONB, -- Dados estruturados do cupom
  
  -- Controle de impressão
  status VARCHAR(20) NOT NULL DEFAULT 'pendente', -- pendente, imprimindo, impresso, erro
  tentativas INTEGER DEFAULT 0,
  max_tentativas INTEGER DEFAULT 3,
  erro_mensagem TEXT,
  
  -- Configuração da impressora
  impressora_nome VARCHAR(255),
  caixa_numero INTEGER,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  impresso_at TIMESTAMP WITH TIME ZONE,
  
  -- Índices para busca rápida
  CONSTRAINT fila_impressao_status_check CHECK (status IN ('pendente', 'imprimindo', 'impresso', 'erro', 'cancelado'))
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_fila_impressao_status ON fila_impressao(status);
CREATE INDEX IF NOT EXISTS idx_fila_impressao_empresa ON fila_impressao(empresa_id);
CREATE INDEX IF NOT EXISTS idx_fila_impressao_caixa ON fila_impressao(caixa_id);
CREATE INDEX IF NOT EXISTS idx_fila_impressao_created ON fila_impressao(created_at DESC);

-- RLS
ALTER TABLE fila_impressao ENABLE ROW LEVEL SECURITY;

-- Política de acesso
CREATE POLICY "Acesso fila_impressao" ON fila_impressao
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Trigger para atualizar updated_at
CREATE OR REPLACE FUNCTION update_fila_impressao_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_fila_impressao ON fila_impressao;
CREATE TRIGGER trigger_update_fila_impressao
  BEFORE UPDATE ON fila_impressao
  FOR EACH ROW
  EXECUTE FUNCTION update_fila_impressao_updated_at();

-- Função para limpar registros antigos (manter apenas últimos 7 dias)
CREATE OR REPLACE FUNCTION limpar_fila_impressao_antiga()
RETURNS void AS $$
BEGIN
  DELETE FROM fila_impressao 
  WHERE status IN ('impresso', 'erro', 'cancelado') 
  AND created_at < NOW() - INTERVAL '7 days';
END;
$$ LANGUAGE plpgsql;
