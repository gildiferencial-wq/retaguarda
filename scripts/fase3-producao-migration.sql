-- Fase 3: Tabelas para modulo de Producao

-- 1. Cadastro de Etapas/Processos de producao
CREATE TABLE IF NOT EXISTS producao_etapas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES empresas(id),
  nome VARCHAR(200) NOT NULL,
  descricao TEXT,
  tempo_estimado_minutos INTEGER DEFAULT 0,
  ordem INTEGER DEFAULT 0,
  ativa BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_producao_etapas_empresa ON producao_etapas(empresa_id);

-- 2. Ordens de Producao
CREATE TABLE IF NOT EXISTS ordens_producao (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES empresas(id),
  filial_id UUID NOT NULL REFERENCES filiais(id),
  numero SERIAL,
  status VARCHAR(30) DEFAULT 'EM_ANDAMENTO',
  descricao TEXT,
  data_inicio TIMESTAMPTZ DEFAULT now(),
  data_fim TIMESTAMPTZ,
  tempo_total_minutos INTEGER DEFAULT 0,
  custo_total NUMERIC(12,2) DEFAULT 0,
  observacao TEXT,
  created_by UUID REFERENCES operadores(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ordens_producao_empresa ON ordens_producao(empresa_id);
CREATE INDEX IF NOT EXISTS idx_ordens_producao_filial ON ordens_producao(filial_id);

-- 3. Etapas executadas dentro de cada Ordem
CREATE TABLE IF NOT EXISTS ordens_producao_etapas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ordem_id UUID NOT NULL REFERENCES ordens_producao(id) ON DELETE CASCADE,
  etapa_id UUID NOT NULL REFERENCES producao_etapas(id),
  etapa_nome VARCHAR(200),
  status VARCHAR(30) DEFAULT 'PENDENTE',
  inicio TIMESTAMPTZ,
  fim TIMESTAMPTZ,
  tempo_real_minutos INTEGER DEFAULT 0,
  observacao TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ordens_etapas_ordem ON ordens_producao_etapas(ordem_id);

-- 4. Insumos consumidos na Ordem (materia prima)
CREATE TABLE IF NOT EXISTS ordens_producao_insumos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ordem_id UUID NOT NULL REFERENCES ordens_producao(id) ON DELETE CASCADE,
  produto_id UUID NOT NULL REFERENCES produtos(id),
  quantidade NUMERIC(12,4) NOT NULL DEFAULT 0,
  custo_unitario NUMERIC(12,4) DEFAULT 0,
  custo_total NUMERIC(12,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ordens_insumos_ordem ON ordens_producao_insumos(ordem_id);

-- 5. Produtos acabados gerados na Ordem
CREATE TABLE IF NOT EXISTS ordens_producao_produtos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ordem_id UUID NOT NULL REFERENCES ordens_producao(id) ON DELETE CASCADE,
  produto_id UUID NOT NULL REFERENCES produtos(id),
  quantidade_produzida NUMERIC(12,4) NOT NULL DEFAULT 0,
  custo_unitario_calculado NUMERIC(12,4) DEFAULT 0,
  custo_anterior NUMERIC(12,4) DEFAULT 0,
  custo_medio_novo NUMERIC(12,4) DEFAULT 0,
  custo_aplicado BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ordens_produtos_ordem ON ordens_producao_produtos(ordem_id);
