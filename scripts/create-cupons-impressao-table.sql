-- Tabela para armazenar cupons pendentes de impressão
-- O PrintService (executável) monitora esta tabela e imprime automaticamente

CREATE TABLE IF NOT EXISTS cupons_impressao (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID REFERENCES empresas(id),
  filial_id UUID REFERENCES filiais(id),
  caixa_id UUID REFERENCES caixas(id),
  venda_id UUID REFERENCES vendas(id),
  
  -- Dados do cupom (formato ESC/POS ou texto)
  conteudo_cupom TEXT NOT NULL,
  formato VARCHAR(20) DEFAULT 'escpos', -- 'escpos', 'texto', 'html'
  
  -- Identificação do terminal/impressora
  terminal_id VARCHAR(100), -- ID único do computador que deve imprimir
  impressora_nome VARCHAR(200), -- Nome da impressora configurada
  
  -- Controle de status
  status VARCHAR(20) DEFAULT 'pendente', -- 'pendente', 'imprimindo', 'impresso', 'erro'
  tentativas INTEGER DEFAULT 0,
  erro_mensagem TEXT,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  impresso_em TIMESTAMP WITH TIME ZONE,
  
  -- Metadados
  numero_cupom VARCHAR(50),
  operador_nome VARCHAR(100)
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_cupons_impressao_status ON cupons_impressao(status);
CREATE INDEX IF NOT EXISTS idx_cupons_impressao_terminal ON cupons_impressao(terminal_id, status);
CREATE INDEX IF NOT EXISTS idx_cupons_impressao_created ON cupons_impressao(created_at DESC);

-- RLS Policy
ALTER TABLE cupons_impressao ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Acesso cupons_impressao" ON cupons_impressao
  FOR ALL USING (true);

-- Comentário na tabela
COMMENT ON TABLE cupons_impressao IS 'Fila de cupons para impressão automática pelo PrintService';
