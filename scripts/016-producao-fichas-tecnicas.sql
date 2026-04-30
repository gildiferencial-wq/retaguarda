-- =============================================
-- MÓDULO DE PRODUÇÃO - FICHAS TÉCNICAS E RECEITAS
-- =============================================

-- Tabela de Fichas Técnicas (Receitas de Produção)
CREATE TABLE IF NOT EXISTS fichas_tecnicas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  produto_id UUID NOT NULL REFERENCES produtos(id) ON DELETE CASCADE, -- Produto final a ser produzido
  codigo VARCHAR(50),
  nome VARCHAR(255) NOT NULL,
  descricao TEXT,
  rendimento_padrao NUMERIC(12,4) DEFAULT 1, -- Quantidade produzida com a receita base
  unidade_rendimento VARCHAR(10) DEFAULT 'UN',
  tempo_producao_minutos INTEGER DEFAULT 0,
  custo_mao_obra NUMERIC(12,4) DEFAULT 0,
  custo_total_estimado NUMERIC(12,4) DEFAULT 0,
  observacoes TEXT,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Índices para fichas_tecnicas
CREATE INDEX IF NOT EXISTS idx_fichas_tecnicas_empresa ON fichas_tecnicas(empresa_id);
CREATE INDEX IF NOT EXISTS idx_fichas_tecnicas_produto ON fichas_tecnicas(produto_id);

-- Tabela de Insumos da Ficha Técnica
-- Os insumos são produtos do cadastro de produtos
CREATE TABLE IF NOT EXISTS fichas_tecnicas_insumos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ficha_tecnica_id UUID NOT NULL REFERENCES fichas_tecnicas(id) ON DELETE CASCADE,
  produto_id UUID NOT NULL REFERENCES produtos(id), -- Insumo (do cadastro de produtos)
  quantidade NUMERIC(12,4) NOT NULL DEFAULT 0,
  unidade VARCHAR(10) DEFAULT 'UN',
  custo_unitario NUMERIC(12,4) DEFAULT 0, -- Custo no momento do cadastro
  custo_total NUMERIC(12,4) DEFAULT 0,
  percentual_perda NUMERIC(5,2) DEFAULT 0, -- Percentual de perda estimado
  observacao TEXT,
  ordem INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Índices para fichas_tecnicas_insumos
CREATE INDEX IF NOT EXISTS idx_fichas_tecnicas_insumos_ficha ON fichas_tecnicas_insumos(ficha_tecnica_id);
CREATE INDEX IF NOT EXISTS idx_fichas_tecnicas_insumos_produto ON fichas_tecnicas_insumos(produto_id);

-- Tabela de Etapas da Ficha Técnica
CREATE TABLE IF NOT EXISTS fichas_tecnicas_etapas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ficha_tecnica_id UUID NOT NULL REFERENCES fichas_tecnicas(id) ON DELETE CASCADE,
  etapa_id UUID REFERENCES producao_etapas(id), -- Referência à etapa padrão (opcional)
  nome VARCHAR(255) NOT NULL,
  descricao TEXT,
  ordem INTEGER NOT NULL DEFAULT 0,
  tempo_estimado_minutos INTEGER DEFAULT 0,
  
  -- Configuração de execução (interno/externo)
  tipo_execucao VARCHAR(20) DEFAULT 'INTERNA', -- INTERNA, EXTERNA, MISTA
  percentual_externo NUMERIC(5,2) DEFAULT 0, -- Se MISTA, qual % é externo
  
  -- Prestador externo (do cadastro de fornecedores)
  fornecedor_id BIGINT REFERENCES fornecedores(id),
  custo_mao_obra_interna NUMERIC(12,4) DEFAULT 0,
  custo_servico_externo NUMERIC(12,4) DEFAULT 0, -- Custo por unidade produzida
  
  obrigatoria BOOLEAN DEFAULT true,
  observacao TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Índices para fichas_tecnicas_etapas
CREATE INDEX IF NOT EXISTS idx_fichas_tecnicas_etapas_ficha ON fichas_tecnicas_etapas(ficha_tecnica_id);
CREATE INDEX IF NOT EXISTS idx_fichas_tecnicas_etapas_fornecedor ON fichas_tecnicas_etapas(fornecedor_id);

-- Atualizar tabela de ordens_producao para suportar novos campos
ALTER TABLE ordens_producao 
  ADD COLUMN IF NOT EXISTS ficha_tecnica_id UUID REFERENCES fichas_tecnicas(id),
  ADD COLUMN IF NOT EXISTS tipo_ordem VARCHAR(20) DEFAULT 'DEFINIDA', -- DEFINIDA ou MANIPULADA
  ADD COLUMN IF NOT EXISTS ordem_mae_id UUID REFERENCES ordens_producao(id), -- Para ordens filhas
  ADD COLUMN IF NOT EXISTS sufixo VARCHAR(10), -- Ex: -A, -B para ordens filhas
  ADD COLUMN IF NOT EXISTS lote_fabricacao VARCHAR(50),
  ADD COLUMN IF NOT EXISTS quantidade_solicitada NUMERIC(12,4),
  ADD COLUMN IF NOT EXISTS quantidade_produzida NUMERIC(12,4),
  ADD COLUMN IF NOT EXISTS custo_insumos NUMERIC(12,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS custo_mao_obra NUMERIC(12,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS custo_servicos_externos NUMERIC(12,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS custo_total NUMERIC(12,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS custo_unitario NUMERIC(12,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS data_previsao_inicio DATE,
  ADD COLUMN IF NOT EXISTS data_previsao_fim DATE,
  ADD COLUMN IF NOT EXISTS data_inicio_real TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS data_fim_real TIMESTAMPTZ;

-- Atualizar tabela de etapas da ordem para suportar novos campos
ALTER TABLE ordens_producao_etapas
  ADD COLUMN IF NOT EXISTS ficha_etapa_id UUID REFERENCES fichas_tecnicas_etapas(id),
  ADD COLUMN IF NOT EXISTS tipo_execucao VARCHAR(20) DEFAULT 'INTERNA',
  ADD COLUMN IF NOT EXISTS percentual_externo NUMERIC(5,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS fornecedor_id BIGINT REFERENCES fornecedores(id),
  ADD COLUMN IF NOT EXISTS quantidade_entrada NUMERIC(12,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS quantidade_saida NUMERIC(12,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS quantidade_perda NUMERIC(12,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS custo_mao_obra NUMERIC(12,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS custo_servico_externo NUMERIC(12,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS data_envio_externo TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS data_retorno_externo TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS conta_pagar_id UUID, -- Referência ao contas a pagar gerado
  ADD COLUMN IF NOT EXISTS observacao TEXT;

-- Atualizar tabela de insumos da ordem para suportar novos campos
ALTER TABLE ordens_producao_insumos
  ADD COLUMN IF NOT EXISTS ficha_insumo_id UUID REFERENCES fichas_tecnicas_insumos(id),
  ADD COLUMN IF NOT EXISTS quantidade_prevista NUMERIC(12,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS quantidade_utilizada NUMERIC(12,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS quantidade_devolvida NUMERIC(12,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS custo_unitario NUMERIC(12,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS custo_total NUMERIC(12,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS lote_insumo VARCHAR(50),
  ADD COLUMN IF NOT EXISTS substituido BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS produto_original_id UUID REFERENCES produtos(id);

-- Tabela de histórico de custos de produção
CREATE TABLE IF NOT EXISTS producao_historico_custos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  produto_id UUID NOT NULL REFERENCES produtos(id),
  ordem_producao_id UUID REFERENCES ordens_producao(id),
  lote_fabricacao VARCHAR(50),
  quantidade_produzida NUMERIC(12,4),
  custo_insumos NUMERIC(12,4),
  custo_mao_obra NUMERIC(12,4),
  custo_servicos NUMERIC(12,4),
  custo_total NUMERIC(12,4),
  custo_unitario NUMERIC(12,4),
  custo_anterior NUMERIC(12,4), -- Custo antes da atualização
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Índices para histórico de custos
CREATE INDEX IF NOT EXISTS idx_producao_historico_custos_empresa ON producao_historico_custos(empresa_id);
CREATE INDEX IF NOT EXISTS idx_producao_historico_custos_produto ON producao_historico_custos(produto_id);
CREATE INDEX IF NOT EXISTS idx_producao_historico_custos_ordem ON producao_historico_custos(ordem_producao_id);

-- RLS Policies
ALTER TABLE fichas_tecnicas ENABLE ROW LEVEL SECURITY;
ALTER TABLE fichas_tecnicas_insumos ENABLE ROW LEVEL SECURITY;
ALTER TABLE fichas_tecnicas_etapas ENABLE ROW LEVEL SECURITY;
ALTER TABLE producao_historico_custos ENABLE ROW LEVEL SECURITY;

-- Policies para fichas_tecnicas
DROP POLICY IF EXISTS "Permitir acesso fichas_tecnicas" ON fichas_tecnicas;
CREATE POLICY "Permitir acesso fichas_tecnicas" ON fichas_tecnicas FOR ALL USING (true);

-- Policies para fichas_tecnicas_insumos
DROP POLICY IF EXISTS "Permitir acesso fichas_tecnicas_insumos" ON fichas_tecnicas_insumos;
CREATE POLICY "Permitir acesso fichas_tecnicas_insumos" ON fichas_tecnicas_insumos FOR ALL USING (true);

-- Policies para fichas_tecnicas_etapas
DROP POLICY IF EXISTS "Permitir acesso fichas_tecnicas_etapas" ON fichas_tecnicas_etapas;
CREATE POLICY "Permitir acesso fichas_tecnicas_etapas" ON fichas_tecnicas_etapas FOR ALL USING (true);

-- Policies para producao_historico_custos
DROP POLICY IF EXISTS "Permitir acesso producao_historico_custos" ON producao_historico_custos;
CREATE POLICY "Permitir acesso producao_historico_custos" ON producao_historico_custos FOR ALL USING (true);

-- Função para gerar número de lote
CREATE OR REPLACE FUNCTION gerar_lote_producao(p_empresa_id UUID)
RETURNS VARCHAR(50) AS $$
DECLARE
  v_ano INTEGER;
  v_sequencia INTEGER;
  v_lote VARCHAR(50);
BEGIN
  v_ano := EXTRACT(YEAR FROM CURRENT_DATE);
  
  -- Buscar próxima sequência do ano
  SELECT COALESCE(MAX(
    CAST(SUBSTRING(lote_fabricacao FROM 'LOTE-\d{4}-(\d+)') AS INTEGER)
  ), 0) + 1
  INTO v_sequencia
  FROM ordens_producao
  WHERE empresa_id = p_empresa_id
    AND lote_fabricacao LIKE 'LOTE-' || v_ano || '-%';
  
  v_lote := 'LOTE-' || v_ano || '-' || LPAD(v_sequencia::TEXT, 4, '0');
  
  RETURN v_lote;
END;
$$ LANGUAGE plpgsql;
