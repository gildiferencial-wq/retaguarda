-- Adicionar campo de acesso ao fechamento mensal na tabela usuarios
ALTER TABLE usuarios 
ADD COLUMN IF NOT EXISTS acesso_fechamento_mensal BOOLEAN DEFAULT FALSE;

-- Adicionar campo fabricante na tabela fornecedores
ALTER TABLE fornecedores 
ADD COLUMN IF NOT EXISTS fabricante BOOLEAN DEFAULT FALSE;

-- Adicionar campos na tabela despesas
ALTER TABLE despesas 
ADD COLUMN IF NOT EXISTS listar_individualmente BOOLEAN DEFAULT FALSE;

ALTER TABLE despesas 
ADD COLUMN IF NOT EXISTS conta_balanco_patrimonial BOOLEAN DEFAULT FALSE;

-- Criar tabela de fechamentos mensais
CREATE TABLE IF NOT EXISTS fechamentos_mensais (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id UUID NOT NULL REFERENCES empresas(id),
  filial_id UUID REFERENCES filiais(id),
  mes_referencia DATE NOT NULL,
  tipo VARCHAR(50) NOT NULL, -- 'vendas', 'despesas', 'industria', 'movimentacao', 'patrimonial'
  dados JSONB NOT NULL,
  gerado_por UUID REFERENCES usuarios(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_fechamentos_empresa ON fechamentos_mensais(empresa_id);
CREATE INDEX IF NOT EXISTS idx_fechamentos_filial ON fechamentos_mensais(filial_id);
CREATE INDEX IF NOT EXISTS idx_fechamentos_mes ON fechamentos_mensais(mes_referencia);
CREATE INDEX IF NOT EXISTS idx_fechamentos_tipo ON fechamentos_mensais(tipo);

-- RLS para fechamentos_mensais
ALTER TABLE fechamentos_mensais ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Fechamentos por empresa" ON fechamentos_mensais;
CREATE POLICY "Fechamentos por empresa" ON fechamentos_mensais
  FOR ALL USING (
    empresa_id IN (
      SELECT empresa_id FROM usuarios WHERE auth_id = auth.uid()
    )
  );

-- Comentários para documentação
COMMENT ON COLUMN usuarios.acesso_fechamento_mensal IS 'Usuário com autorização a consultar o botão Fechamento Mensal';
COMMENT ON COLUMN fornecedores.fabricante IS 'Indica se o fornecedor é um fabricante/indústria';
COMMENT ON COLUMN despesas.listar_individualmente IS 'Listar despesa individualmente nos relatórios';
COMMENT ON COLUMN despesas.conta_balanco_patrimonial IS 'Incluir no balanço patrimonial';
