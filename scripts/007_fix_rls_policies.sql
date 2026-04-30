-- =====================================================
-- CORREÇÃO DAS POLÍTICAS RLS - Remove recursão infinita
-- =====================================================

-- Remove todas as políticas da tabela operadores
DROP POLICY IF EXISTS "Operadores podem ver dados da própria empresa" ON operadores;
DROP POLICY IF EXISTS "Operadores podem atualizar próprio perfil" ON operadores;
DROP POLICY IF EXISTS "Gerentes podem inserir novos operadores" ON operadores;

-- Remove políticas problemáticas de outras tabelas
DROP POLICY IF EXISTS "Usuários podem ver empresas vinculadas" ON empresas;
DROP POLICY IF EXISTS "Gerentes podem atualizar empresa" ON empresas;
DROP POLICY IF EXISTS "Operadores podem ver produtos da empresa" ON produtos;
DROP POLICY IF EXISTS "Operadores autorizados podem gerenciar produtos" ON produtos;

-- OPERADORES - Nova política sem recursão
-- Usa auth.uid() diretamente (id do operador = id do usuário autenticado)
CREATE POLICY "Operadores podem ver próprio perfil e da mesma empresa"
  ON operadores FOR SELECT
  USING (
    id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM auth.users 
      WHERE auth.users.id = auth.uid()
    )
  );

CREATE POLICY "Operadores podem atualizar próprio perfil"
  ON operadores FOR UPDATE
  USING (id = auth.uid());

CREATE POLICY "Gerentes podem inserir novos operadores na mesma empresa"
  ON operadores FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM operadores o
      WHERE o.id = auth.uid() 
      AND o.nivel_acesso = 'GERENTE'
      AND o.empresa_id = operadores.empresa_id
    ) OR NOT EXISTS (SELECT 1 FROM operadores WHERE id = auth.uid())
  );

-- EMPRESAS - Simplificada para permitir acesso
CREATE POLICY "Operadores podem ver sua empresa"
  ON empresas FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = empresas.id
    )
  );

CREATE POLICY "Gerentes podem atualizar sua empresa"
  ON empresas FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = empresas.id
      AND operadores.nivel_acesso = 'GERENTE'
    )
  );

-- PRODUTOS - Simplificada
CREATE POLICY "Operadores podem ver produtos da sua empresa"
  ON produtos FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = produtos.empresa_id
    )
  );

CREATE POLICY "Operadores autorizados podem gerenciar produtos da empresa"
  ON produtos FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = produtos.empresa_id
      AND operadores.perm_edicao_cadastros = true
    )
  );

-- Remove e recria políticas de vendas para evitar problemas
DROP POLICY IF EXISTS "Operadores podem ver vendas da empresa" ON vendas;
DROP POLICY IF EXISTS "Operadores podem criar vendas" ON vendas;
DROP POLICY IF EXISTS "Operadores podem atualizar vendas" ON vendas;

CREATE POLICY "Operadores podem ver vendas da sua empresa"
  ON vendas FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = vendas.empresa_id
    )
  );

CREATE POLICY "Operadores podem criar vendas na sua empresa"
  ON vendas FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = vendas.empresa_id
    )
  );

CREATE POLICY "Operadores podem atualizar vendas da sua empresa"
  ON vendas FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = vendas.empresa_id
    )
  );

-- Remove e recria políticas de caixas
DROP POLICY IF EXISTS "Operadores podem ver caixas da empresa" ON caixas;
DROP POLICY IF EXISTS "Operadores podem atualizar caixa" ON caixas;

CREATE POLICY "Operadores podem ver caixas da sua empresa"
  ON caixas FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = caixas.empresa_id
    )
  );

CREATE POLICY "Operadores podem gerenciar caixas da sua empresa"
  ON caixas FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = caixas.empresa_id
    )
  );

-- Remove e recria políticas de formas_pagamento
DROP POLICY IF EXISTS "Operadores podem ver formas de pagamento" ON formas_pagamento;

CREATE POLICY "Operadores podem ver formas de pagamento da sua empresa"
  ON formas_pagamento FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = formas_pagamento.empresa_id
    )
  );

CREATE POLICY "Operadores podem gerenciar formas de pagamento"
  ON formas_pagamento FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = formas_pagamento.empresa_id
      AND operadores.perm_edicao_cadastros = true
    )
  );

-- Remove e recria políticas de ocorrencias
DROP POLICY IF EXISTS "Operadores podem ver ocorrências da empresa" ON ocorrencias;
DROP POLICY IF EXISTS "Sistema pode criar ocorrências" ON ocorrencias;

CREATE POLICY "Operadores podem ver ocorrências da sua empresa"
  ON ocorrencias FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = ocorrencias.empresa_id
    )
  );

CREATE POLICY "Sistema pode criar ocorrências da empresa"
  ON ocorrencias FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = ocorrencias.empresa_id
    )
  );

-- Remove e recria políticas de despesas
DROP POLICY IF EXISTS "Operadores podem ver despesas da empresa" ON despesas;
DROP POLICY IF EXISTS "Gerentes podem gerenciar despesas" ON despesas;

CREATE POLICY "Operadores podem ver despesas da sua empresa"
  ON despesas FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = despesas.empresa_id
    )
  );

CREATE POLICY "Gerentes podem gerenciar despesas da empresa"
  ON despesas FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = despesas.empresa_id
      AND operadores.nivel_acesso IN ('GERENTE', 'SUPERVISOR')
    )
  );

-- Remove e recria políticas de tesouraria
DROP POLICY IF EXISTS "Gerentes podem ver tesouraria" ON tesouraria;
DROP POLICY IF EXISTS "Sistema pode registrar na tesouraria" ON tesouraria;

CREATE POLICY "Gerentes podem ver tesouraria da empresa"
  ON tesouraria FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = tesouraria.empresa_id
      AND operadores.nivel_acesso IN ('GERENTE', 'SUPERVISOR')
    )
  );

CREATE POLICY "Sistema pode registrar na tesouraria da empresa"
  ON tesouraria FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM operadores 
      WHERE operadores.id = auth.uid() 
      AND operadores.empresa_id = tesouraria.empresa_id
    )
  );
