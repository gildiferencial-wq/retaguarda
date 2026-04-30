-- Script 011: Corrigir APENAS as políticas RLS das tabelas existentes
-- Remove políticas existentes e cria políticas simples

-- ============================================
-- REMOVER TODAS AS POLÍTICAS EXISTENTES
-- ============================================

DO $$ 
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN 
        SELECT schemaname, tablename, policyname 
        FROM pg_policies 
        WHERE schemaname = 'public'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', 
            pol.policyname, pol.schemaname, pol.tablename);
    END LOOP;
END $$;

-- ============================================
-- CRIAR POLÍTICAS RLS SIMPLES
-- ============================================

-- Tabela: empresas
DROP POLICY IF EXISTS "Todos podem ver empresas" ON empresas;
DROP POLICY IF EXISTS "Todos podem editar empresas" ON empresas;
CREATE POLICY "Todos podem ver empresas" ON empresas FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Todos podem editar empresas" ON empresas FOR ALL USING (auth.uid() IS NOT NULL);

-- Tabela: cfop
DROP POLICY IF EXISTS "Todos podem ver CFOP" ON cfop;
CREATE POLICY "Todos podem ver CFOP" ON cfop FOR SELECT USING (auth.uid() IS NOT NULL);

-- Tabela: cst_icms
DROP POLICY IF EXISTS "Todos podem ver CST ICMS" ON cst_icms;
CREATE POLICY "Todos podem ver CST ICMS" ON cst_icms FOR SELECT USING (auth.uid() IS NOT NULL);

-- Tabela: cst_pis_cofins
DROP POLICY IF EXISTS "Todos podem ver CST PIS COFINS" ON cst_pis_cofins;
CREATE POLICY "Todos podem ver CST PIS COFINS" ON cst_pis_cofins FOR SELECT USING (auth.uid() IS NOT NULL);

-- Tabela: ncm
DROP POLICY IF EXISTS "Todos podem ver NCM" ON ncm;
CREATE POLICY "Todos podem ver NCM" ON ncm FOR SELECT USING (auth.uid() IS NOT NULL);

-- Tabela: produtos
DROP POLICY IF EXISTS "Todos podem gerenciar produtos" ON produtos;
CREATE POLICY "Todos podem gerenciar produtos" ON produtos FOR ALL USING (auth.uid() IS NOT NULL);

-- Tabela: formas_pagamento
DROP POLICY IF EXISTS "Todos podem gerenciar formas de pagamento" ON formas_pagamento;
CREATE POLICY "Todos podem gerenciar formas de pagamento" ON formas_pagamento FOR ALL USING (auth.uid() IS NOT NULL);

-- Tabela: operadores
DROP POLICY IF EXISTS "Todos podem gerenciar operadores" ON operadores;
CREATE POLICY "Todos podem gerenciar operadores" ON operadores FOR ALL USING (auth.uid() IS NOT NULL);

-- Tabela: caixas
DROP POLICY IF EXISTS "Todos podem gerenciar caixas" ON caixas;
CREATE POLICY "Todos podem gerenciar caixas" ON caixas FOR ALL USING (auth.uid() IS NOT NULL);

-- Tabela: movimentos_caixa
DROP POLICY IF EXISTS "Todos podem gerenciar movimentos" ON movimentos_caixa;
CREATE POLICY "Todos podem gerenciar movimentos" ON movimentos_caixa FOR ALL USING (auth.uid() IS NOT NULL);

-- Tabela: sangrias
DROP POLICY IF EXISTS "Todos podem gerenciar sangrias" ON sangrias;
CREATE POLICY "Todos podem gerenciar sangrias" ON sangrias FOR ALL USING (auth.uid() IS NOT NULL);

-- Tabela: tesouraria
DROP POLICY IF EXISTS "Todos podem gerenciar tesouraria" ON tesouraria;
CREATE POLICY "Todos podem gerenciar tesouraria" ON tesouraria FOR ALL USING (auth.uid() IS NOT NULL);

-- Tabela: vendas
DROP POLICY IF EXISTS "Todos podem gerenciar vendas" ON vendas;
CREATE POLICY "Todos podem gerenciar vendas" ON vendas FOR ALL USING (auth.uid() IS NOT NULL);

-- Tabela: vendas_itens
DROP POLICY IF EXISTS "Todos podem gerenciar itens de vendas" ON vendas_itens;
CREATE POLICY "Todos podem gerenciar itens de vendas" ON vendas_itens FOR ALL USING (auth.uid() IS NOT NULL);

-- Tabela: vendas_pagamentos
DROP POLICY IF EXISTS "Todos podem gerenciar pagamentos" ON vendas_pagamentos;
CREATE POLICY "Todos podem gerenciar pagamentos" ON vendas_pagamentos FOR ALL USING (auth.uid() IS NOT NULL);

-- Tabela: nfce
DROP POLICY IF EXISTS "Todos podem gerenciar NFCe" ON nfce;
CREATE POLICY "Todos podem gerenciar NFCe" ON nfce FOR ALL USING (auth.uid() IS NOT NULL);

-- Tabela: ocorrencias
DROP POLICY IF EXISTS "Todos podem gerenciar ocorrencias" ON ocorrencias;
CREATE POLICY "Todos podem gerenciar ocorrencias" ON ocorrencias FOR ALL USING (auth.uid() IS NOT NULL);

-- Tabela: operadores_diferencas
DROP POLICY IF EXISTS "Todos podem gerenciar diferencas" ON operadores_diferencas;
CREATE POLICY "Todos podem gerenciar diferencas" ON operadores_diferencas FOR ALL USING (auth.uid() IS NOT NULL);

-- Tabela: despesas
DROP POLICY IF EXISTS "Todos podem gerenciar despesas" ON despesas;
CREATE POLICY "Todos podem gerenciar despesas" ON despesas FOR ALL USING (auth.uid() IS NOT NULL);

-- ============================================
-- SUCESSO
-- ============================================
DO $$ BEGIN RAISE NOTICE 'Políticas RLS corrigidas com sucesso!'; END $$;
