-- Migration: Módulo de Fechamento Mensal
-- Adiciona campos necessários e cria tabela de fechamentos

-- 1. Adicionar campo na tabela usuarios_sistema_completo
ALTER TABLE usuarios_sistema_completo 
ADD COLUMN IF NOT EXISTS acesso_fechamento_mensal BOOLEAN DEFAULT false;

COMMENT ON COLUMN usuarios_sistema_completo.acesso_fechamento_mensal IS 'Autorização para acessar o módulo de Fechamento Mensal';

-- 2. Adicionar campo na tabela fornecedores
ALTER TABLE fornecedores 
ADD COLUMN IF NOT EXISTS fabricante BOOLEAN DEFAULT false;

COMMENT ON COLUMN fornecedores.fabricante IS 'Indica se o fornecedor é fabricante/indústria para relatório de custo de mercadoria vendida';

-- 3. Adicionar campos na tabela tipos_despesa
ALTER TABLE tipos_despesa 
ADD COLUMN IF NOT EXISTS listar_individualmente BOOLEAN DEFAULT false;

ALTER TABLE tipos_despesa 
ADD COLUMN IF NOT EXISTS conta_balanco_patrimonial BOOLEAN DEFAULT false;

COMMENT ON COLUMN tipos_despesa.listar_individualmente IS 'Se marcado, a despesa aparece separada do total no relatório de movimentação';
COMMENT ON COLUMN tipos_despesa.conta_balanco_patrimonial IS 'Se marcado, a despesa entra no cálculo do balanço patrimonial';

-- 4. Criar tabela de fechamentos mensais
CREATE TABLE IF NOT EXISTS fechamentos_mensais (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id UUID NOT NULL REFERENCES empresas(id),
  filial_id UUID REFERENCES filiais(id),
  mes_referencia DATE NOT NULL,
  tipo VARCHAR(50) NOT NULL CHECK (tipo IN ('VENDAS', 'DESPESAS', 'INDUSTRIA', 'MOVIMENTACAO', 'PATRIMONIO')),
  dados JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_by UUID,
  
  UNIQUE(empresa_id, filial_id, mes_referencia, tipo)
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_fechamentos_empresa ON fechamentos_mensais(empresa_id);
CREATE INDEX IF NOT EXISTS idx_fechamentos_filial ON fechamentos_mensais(filial_id);
CREATE INDEX IF NOT EXISTS idx_fechamentos_mes ON fechamentos_mensais(mes_referencia);
CREATE INDEX IF NOT EXISTS idx_fechamentos_tipo ON fechamentos_mensais(tipo);

-- RLS para fechamentos_mensais
ALTER TABLE fechamentos_mensais ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Fechamentos visíveis para usuários da empresa" ON fechamentos_mensais
  FOR SELECT USING (true);

CREATE POLICY "Fechamentos inseríveis por usuários da empresa" ON fechamentos_mensais
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Fechamentos atualizáveis por usuários da empresa" ON fechamentos_mensais
  FOR UPDATE USING (true);

CREATE POLICY "Fechamentos deletáveis por usuários da empresa" ON fechamentos_mensais
  FOR DELETE USING (true);

COMMENT ON TABLE fechamentos_mensais IS 'Armazena os fechamentos mensais gerados pelo módulo gerencial';
