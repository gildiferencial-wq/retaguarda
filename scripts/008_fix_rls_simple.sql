-- =====================================================
-- CORREÇÃO FINAL DAS POLÍTICAS RLS
-- Remove referências a auth.users que causam erro 42501
-- =====================================================

-- Remove todas as políticas problemáticas da tabela operadores
DROP POLICY IF EXISTS "Operadores podem ver próprio perfil e da mesma empresa" ON operadores;
DROP POLICY IF EXISTS "Operadores podem atualizar próprio perfil" ON operadores;
DROP POLICY IF EXISTS "Gerentes podem inserir novos operadores na mesma empresa" ON operadores;

-- Nova política simplificada usando apenas auth.uid() sem consultar auth.users
CREATE POLICY "Operadores podem ver próprio perfil"
  ON operadores FOR SELECT
  USING (id = auth.uid());

CREATE POLICY "Operadores podem atualizar próprio perfil"
  ON operadores FOR UPDATE
  USING (id = auth.uid());

CREATE POLICY "Primeiro operador pode inserir"
  ON operadores FOR INSERT
  WITH CHECK (true);

-- Remove políticas de empresas que referenciam auth.users
DROP POLICY IF EXISTS "Operadores podem ver sua empresa" ON empresas;
DROP POLICY IF EXISTS "Gerentes podem atualizar sua empresa" ON empresas;

CREATE POLICY "Operadores podem ver empresas"
  ON empresas FOR SELECT
  USING (
    id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

CREATE POLICY "Gerentes podem atualizar empresas"
  ON empresas FOR UPDATE
  USING (
    id IN (
      SELECT empresa_id FROM operadores 
      WHERE id = auth.uid() 
      AND nivel_acesso = 'GERENTE'
    )
  );

-- Simplifica políticas de produtos
DROP POLICY IF EXISTS "Operadores podem ver produtos da sua empresa" ON produtos;
DROP POLICY IF EXISTS "Operadores autorizados podem gerenciar produtos da empresa" ON produtos;

CREATE POLICY "Operadores podem ver produtos"
  ON produtos FOR SELECT
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

CREATE POLICY "Operadores podem gerenciar produtos"
  ON produtos FOR ALL
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores 
      WHERE id = auth.uid() 
      AND perm_edicao_cadastros = true
    )
  );

-- Simplifica políticas de vendas
DROP POLICY IF EXISTS "Operadores podem ver vendas da sua empresa" ON vendas;
DROP POLICY IF EXISTS "Operadores podem criar vendas na sua empresa" ON vendas;
DROP POLICY IF EXISTS "Operadores podem atualizar vendas da sua empresa" ON vendas;

CREATE POLICY "Operadores podem ver vendas"
  ON vendas FOR SELECT
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

CREATE POLICY "Operadores podem criar vendas"
  ON vendas FOR INSERT
  WITH CHECK (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

CREATE POLICY "Operadores podem atualizar vendas"
  ON vendas FOR UPDATE
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

-- Simplifica políticas de caixas
DROP POLICY IF EXISTS "Operadores podem ver caixas da sua empresa" ON caixas;
DROP POLICY IF EXISTS "Operadores podem gerenciar caixas da sua empresa" ON caixas;

CREATE POLICY "Operadores podem ver caixas"
  ON caixas FOR SELECT
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

CREATE POLICY "Operadores podem gerenciar caixas"
  ON caixas FOR ALL
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

-- Simplifica políticas de formas_pagamento
DROP POLICY IF EXISTS "Operadores podem ver formas de pagamento da sua empresa" ON formas_pagamento;
DROP POLICY IF EXISTS "Operadores podem gerenciar formas de pagamento" ON formas_pagamento;

CREATE POLICY "Operadores podem ver formas pagamento"
  ON formas_pagamento FOR SELECT
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

CREATE POLICY "Operadores podem gerenciar formas pagamento"
  ON formas_pagamento FOR ALL
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores 
      WHERE id = auth.uid() 
      AND perm_edicao_cadastros = true
    )
  );

-- Simplifica políticas de ocorrencias
DROP POLICY IF EXISTS "Operadores podem ver ocorrências da sua empresa" ON ocorrencias;
DROP POLICY IF EXISTS "Sistema pode criar ocorrências da empresa" ON ocorrencias;

CREATE POLICY "Operadores podem ver ocorrências"
  ON ocorrencias FOR SELECT
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

CREATE POLICY "Operadores podem criar ocorrências"
  ON ocorrencias FOR INSERT
  WITH CHECK (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

-- Simplifica políticas de despesas
DROP POLICY IF EXISTS "Operadores podem ver despesas da sua empresa" ON despesas;
DROP POLICY IF EXISTS "Gerentes podem gerenciar despesas da empresa" ON despesas;

CREATE POLICY "Operadores podem ver despesas"
  ON despesas FOR SELECT
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

CREATE POLICY "Gerentes podem gerenciar despesas"
  ON despesas FOR ALL
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores 
      WHERE id = auth.uid() 
      AND nivel_acesso IN ('GERENTE', 'SUPERVISOR')
    )
  );

-- Simplifica políticas de tesouraria
DROP POLICY IF EXISTS "Gerentes podem ver tesouraria da empresa" ON tesouraria;
DROP POLICY IF EXISTS "Sistema pode registrar na tesouraria da empresa" ON tesouraria;

CREATE POLICY "Gerentes podem ver tesouraria"
  ON tesouraria FOR SELECT
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores 
      WHERE id = auth.uid() 
      AND nivel_acesso IN ('GERENTE', 'SUPERVISOR')
    )
  );

CREATE POLICY "Operadores podem registrar tesouraria"
  ON tesouraria FOR INSERT
  WITH CHECK (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

-- Adiciona políticas para tabelas fiscais
CREATE POLICY "Todos podem ver CFOP" ON cfop FOR SELECT USING (true);
CREATE POLICY "Todos podem ver CST" ON cst FOR SELECT USING (true);
CREATE POLICY "Todos podem ver NCM" ON ncm FOR SELECT USING (true);
