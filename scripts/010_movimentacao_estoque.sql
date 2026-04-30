-- Script para implementar movimentação de estoque completa
-- Inclui: baixa por venda, estorno por cancelamento, entrada por inventário

-- 1. Criar tabela de histórico de movimentações por produto (se não existir)
CREATE TABLE IF NOT EXISTS estoque_historico (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  filial_id uuid REFERENCES filiais(id),
  produto_id uuid NOT NULL REFERENCES produtos(id),
  tipo_movimentacao varchar(50) NOT NULL,
  quantidade numeric(15,3) NOT NULL,
  estoque_anterior numeric(15,3) DEFAULT 0,
  estoque_posterior numeric(15,3) DEFAULT 0,
  origem_id uuid,
  observacao text,
  usuario_id uuid,
  created_at timestamp with time zone DEFAULT NOW()
);

-- 2. Adicionar filial_id na tabela vendas se não existir
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vendas' AND column_name = 'filial_id') THEN
    ALTER TABLE vendas ADD COLUMN filial_id uuid REFERENCES filiais(id);
  END IF;
END $$;

-- 3. Adicionar campo estoque_baixado na vendas para controle
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'vendas' AND column_name = 'estoque_baixado') THEN
    ALTER TABLE vendas ADD COLUMN estoque_baixado boolean DEFAULT false;
  END IF;
END $$;

-- 4. Criar tabela temporária para inventário
CREATE TABLE IF NOT EXISTS inventarios_temp (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES empresas(id),
  filial_id uuid NOT NULL REFERENCES filiais(id),
  produto_id uuid REFERENCES produtos(id),
  codigo_produto varchar(50),
  codigo_barras varchar(50),
  descricao varchar(255),
  quantidade_contada numeric(15,3) DEFAULT 0,
  quantidade_sistema numeric(15,3) DEFAULT 0,
  diferenca numeric(15,3) DEFAULT 0,
  valor_custo numeric(15,2) DEFAULT 0,
  valor_venda numeric(15,2) DEFAULT 0,
  importar boolean DEFAULT true,
  erro boolean DEFAULT false,
  mensagem_erro text,
  created_at timestamp with time zone DEFAULT NOW(),
  usuario_id uuid
);

-- 5. Índices para performance
CREATE INDEX IF NOT EXISTS idx_estoque_historico_produto ON estoque_historico(produto_id);
CREATE INDEX IF NOT EXISTS idx_estoque_historico_filial ON estoque_historico(filial_id);
CREATE INDEX IF NOT EXISTS idx_estoque_historico_origem ON estoque_historico(origem, origem_id);
CREATE INDEX IF NOT EXISTS idx_estoque_historico_data ON estoque_historico(created_at);
CREATE INDEX IF NOT EXISTS idx_inventarios_temp_empresa_filial ON inventarios_temp(empresa_id, filial_id);
CREATE INDEX IF NOT EXISTS idx_vendas_filial ON vendas(filial_id) WHERE filial_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_vendas_estoque ON vendas(estoque_baixado) WHERE estoque_baixado = false;
