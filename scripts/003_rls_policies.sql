-- =====================================================
-- ROW LEVEL SECURITY (RLS)
-- Políticas de segurança para todas as tabelas
-- =====================================================

-- EMPRESAS
ALTER TABLE empresas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Usuários podem ver empresas vinculadas"
  ON empresas FOR SELECT
  USING (
    id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

CREATE POLICY "Gerentes podem atualizar empresa"
  ON empresas FOR UPDATE
  USING (
    id IN (
      SELECT empresa_id FROM operadores 
      WHERE id = auth.uid() AND nivel_acesso = 'GERENTE'
    )
  );

-- OPERADORES
ALTER TABLE operadores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Operadores podem ver dados da própria empresa"
  ON operadores FOR SELECT
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

CREATE POLICY "Operadores podem atualizar próprio perfil"
  ON operadores FOR UPDATE
  USING (id = auth.uid());

CREATE POLICY "Gerentes podem inserir novos operadores"
  ON operadores FOR INSERT
  WITH CHECK (
    empresa_id IN (
      SELECT empresa_id FROM operadores 
      WHERE id = auth.uid() AND nivel_acesso = 'GERENTE'
    )
  );

-- PRODUTOS
ALTER TABLE produtos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Operadores podem ver produtos da empresa"
  ON produtos FOR SELECT
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

CREATE POLICY "Operadores autorizados podem gerenciar produtos"
  ON produtos FOR ALL
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores 
      WHERE id = auth.uid() AND perm_edicao_cadastros = true
    )
  );

-- VENDAS
ALTER TABLE vendas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Operadores podem ver vendas da empresa"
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

-- VENDAS_ITENS
ALTER TABLE vendas_itens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Operadores podem ver itens de vendas da empresa"
  ON vendas_itens FOR SELECT
  USING (
    venda_id IN (
      SELECT id FROM vendas WHERE empresa_id IN (
        SELECT empresa_id FROM operadores WHERE id = auth.uid()
      )
    )
  );

CREATE POLICY "Operadores podem gerenciar itens de vendas"
  ON vendas_itens FOR ALL
  USING (
    venda_id IN (
      SELECT id FROM vendas WHERE empresa_id IN (
        SELECT empresa_id FROM operadores WHERE id = auth.uid()
      )
    )
  );

-- VENDAS_PAGAMENTOS
ALTER TABLE vendas_pagamentos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Operadores podem ver pagamentos"
  ON vendas_pagamentos FOR SELECT
  USING (
    venda_id IN (
      SELECT id FROM vendas WHERE empresa_id IN (
        SELECT empresa_id FROM operadores WHERE id = auth.uid()
      )
    )
  );

CREATE POLICY "Operadores podem gerenciar pagamentos"
  ON vendas_pagamentos FOR ALL
  USING (
    venda_id IN (
      SELECT id FROM vendas WHERE empresa_id IN (
        SELECT empresa_id FROM operadores WHERE id = auth.uid()
      )
    )
  );

-- FORMAS_PAGAMENTO
ALTER TABLE formas_pagamento ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Operadores podem ver formas de pagamento"
  ON formas_pagamento FOR SELECT
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

-- CAIXAS
ALTER TABLE caixas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Operadores podem ver caixas da empresa"
  ON caixas FOR SELECT
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

CREATE POLICY "Operadores podem atualizar caixa"
  ON caixas FOR UPDATE
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

-- MOVIMENTOS_CAIXA
ALTER TABLE movimentos_caixa ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Operadores podem ver movimentos de caixa"
  ON movimentos_caixa FOR SELECT
  USING (
    caixa_id IN (
      SELECT id FROM caixas WHERE empresa_id IN (
        SELECT empresa_id FROM operadores WHERE id = auth.uid()
      )
    )
  );

CREATE POLICY "Operadores podem criar movimentos"
  ON movimentos_caixa FOR INSERT
  WITH CHECK (
    caixa_id IN (
      SELECT id FROM caixas WHERE empresa_id IN (
        SELECT empresa_id FROM operadores WHERE id = auth.uid()
      )
    )
  );

-- SANGRIAS
ALTER TABLE sangrias ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Operadores podem ver sangrias"
  ON sangrias FOR SELECT
  USING (
    caixa_id IN (
      SELECT id FROM caixas WHERE empresa_id IN (
        SELECT empresa_id FROM operadores WHERE id = auth.uid()
      )
    )
  );

CREATE POLICY "Operadores autorizados podem fazer sangrias"
  ON sangrias FOR INSERT
  WITH CHECK (
    operador_id = auth.uid() AND
    operador_id IN (
      SELECT id FROM operadores WHERE perm_sangria = true
    )
  );

-- OCORRENCIAS
ALTER TABLE ocorrencias ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Operadores podem ver ocorrências da empresa"
  ON ocorrencias FOR SELECT
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

CREATE POLICY "Sistema pode criar ocorrências"
  ON ocorrencias FOR INSERT
  WITH CHECK (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

-- OPERADORES_DIFERENCAS
ALTER TABLE operadores_diferencas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Operadores podem ver próprias diferenças"
  ON operadores_diferencas FOR SELECT
  USING (
    operador_id = auth.uid() OR
    auth.uid() IN (
      SELECT id FROM operadores WHERE nivel_acesso IN ('GERENTE', 'SUPERVISOR')
    )
  );

CREATE POLICY "Sistema pode registrar diferenças"
  ON operadores_diferencas FOR INSERT
  WITH CHECK (true);

-- DESPESAS
ALTER TABLE despesas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Operadores podem ver despesas da empresa"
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
      WHERE id = auth.uid() AND nivel_acesso IN ('GERENTE', 'SUPERVISOR')
    )
  );

-- TESOURARIA
ALTER TABLE tesouraria ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Gerentes podem ver tesouraria"
  ON tesouraria FOR SELECT
  USING (
    empresa_id IN (
      SELECT empresa_id FROM operadores 
      WHERE id = auth.uid() AND nivel_acesso IN ('GERENTE', 'SUPERVISOR')
    )
  );

CREATE POLICY "Sistema pode registrar na tesouraria"
  ON tesouraria FOR INSERT
  WITH CHECK (
    empresa_id IN (
      SELECT empresa_id FROM operadores WHERE id = auth.uid()
    )
  );

-- Tabelas de referência (CFOP, CST, NCM) - leitura para todos
ALTER TABLE cfop ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Todos podem ver CFOP" ON cfop FOR SELECT USING (true);

ALTER TABLE cst_icms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Todos podem ver CST ICMS" ON cst_icms FOR SELECT USING (true);

ALTER TABLE cst_pis_cofins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Todos podem ver CST PIS/COFINS" ON cst_pis_cofins FOR SELECT USING (true);

ALTER TABLE ncm ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Todos podem ver NCM" ON ncm FOR SELECT USING (true);
