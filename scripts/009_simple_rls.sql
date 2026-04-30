-- Remove todas as políticas antigas
DROP POLICY IF EXISTS "operadores_select" ON operadores;
DROP POLICY IF EXISTS "operadores_insert" ON operadores;
DROP POLICY IF EXISTS "operadores_update" ON operadores;
DROP POLICY IF EXISTS "operadores_delete" ON operadores;

DROP POLICY IF EXISTS "empresa_select" ON empresa;
DROP POLICY IF EXISTS "empresa_update" ON empresa;

DROP POLICY IF EXISTS "produtos_select" ON produtos;
DROP POLICY IF EXISTS "produtos_insert" ON produtos;
DROP POLICY IF EXISTS "produtos_update" ON produtos;
DROP POLICY IF EXISTS "produtos_delete" ON produtos;

DROP POLICY IF EXISTS "vendas_all" ON vendas;
DROP POLICY IF EXISTS "venda_itens_all" ON venda_itens;
DROP POLICY IF EXISTS "abertura_caixa_all" ON abertura_caixa;
DROP POLICY IF EXISTS "fechamento_caixa_all" ON fechamento_caixa;
DROP POLICY IF EXISTS "sangrias_all" ON sangrias;
DROP POLICY IF EXISTS "formas_pagamento_all" ON formas_pagamento;
DROP POLICY IF EXISTS "despesas_all" ON despesas;
DROP POLICY IF EXISTS "tesouraria_all" ON tesouraria;
DROP POLICY IF EXISTS "ocorrencias_all" ON ocorrencias;

-- Políticas simples: se está autenticado, pode acessar
-- OPERADORES
CREATE POLICY "operadores_all" ON operadores
  FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- EMPRESA
CREATE POLICY "empresa_all" ON empresa
  FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- PRODUTOS
CREATE POLICY "produtos_all" ON produtos
  FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- VENDAS
CREATE POLICY "vendas_all" ON vendas
  FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- VENDA_ITENS
CREATE POLICY "venda_itens_all" ON venda_itens
  FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- ABERTURA_CAIXA
CREATE POLICY "abertura_caixa_all" ON abertura_caixa
  FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- FECHAMENTO_CAIXA
CREATE POLICY "fechamento_caixa_all" ON fechamento_caixa
  FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- SANGRIAS
CREATE POLICY "sangrias_all" ON sangrias
  FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- FORMAS_PAGAMENTO
CREATE POLICY "formas_pagamento_all" ON formas_pagamento
  FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- VENDA_PAGAMENTOS
CREATE POLICY "venda_pagamentos_all" ON venda_pagamentos
  FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- DESPESAS
CREATE POLICY "despesas_all" ON despesas
  FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- TESOURARIA
CREATE POLICY "tesouraria_all" ON tesouraria
  FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- OCORRENCIAS
CREATE POLICY "ocorrencias_all" ON ocorrencias
  FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- CFOP, CST, NCM (somente leitura pública)
CREATE POLICY "cfop_select" ON cfop FOR SELECT USING (true);
CREATE POLICY "cst_icms_select" ON cst_icms FOR SELECT USING (true);
CREATE POLICY "cst_pis_cofins_select" ON cst_pis_cofins FOR SELECT USING (true);
CREATE POLICY "ncm_select" ON ncm FOR SELECT USING (true);
