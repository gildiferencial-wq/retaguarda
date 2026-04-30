-- Script para corrigir segurança RLS (Row Level Security)
-- IMPORTANTE: Este script garante isolamento de dados entre empresas

-- ===========================================
-- 1. HABILITAR RLS NA TABELA PRODUTOS
-- ===========================================

-- Habilitar RLS
ALTER TABLE produtos ENABLE ROW LEVEL SECURITY;

-- Remover política antiga se existir
DROP POLICY IF EXISTS "Produtos: acesso por empresa" ON produtos;
DROP POLICY IF EXISTS "Allow public read produtos" ON produtos;
DROP POLICY IF EXISTS "Produtos: acesso total" ON produtos;

-- Criar política que filtra por empresa_id do operador autenticado
CREATE POLICY "Produtos: acesso por empresa" ON produtos
FOR ALL
USING (
  empresa_id IN (
    SELECT empresa_id FROM operadores WHERE id = auth.uid()
  )
  OR
  empresa_id IN (
    SELECT empresa_id FROM company_users WHERE user_id = auth.uid()
  )
);

-- ===========================================
-- 2. CORRIGIR RLS NA TABELA CLIENTES
-- ===========================================

-- A tabela clientes não tem empresa_id diretamente
-- Os clientes são compartilhados (sistema de representantes)
-- Vamos manter como está por enquanto, mas remover "public read"

-- Remover política de leitura pública
DROP POLICY IF EXISTS "Allow public read clientes" ON clientes;

-- ===========================================
-- 3. HABILITAR RLS NA TABELA VENDAS
-- ===========================================

ALTER TABLE vendas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Vendas: acesso por empresa" ON vendas;
DROP POLICY IF EXISTS "Vendas: acesso total" ON vendas;

CREATE POLICY "Vendas: acesso por empresa" ON vendas
FOR ALL
USING (
  empresa_id IN (
    SELECT empresa_id FROM operadores WHERE id = auth.uid()
  )
  OR
  empresa_id IN (
    SELECT empresa_id FROM company_users WHERE user_id = auth.uid()
  )
);

-- ===========================================
-- 4. HABILITAR RLS NA TABELA OPERADORES
-- ===========================================

ALTER TABLE operadores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Operadores: acesso por empresa" ON operadores;
DROP POLICY IF EXISTS "Operadores: acesso total" ON operadores;

CREATE POLICY "Operadores: acesso por empresa" ON operadores
FOR ALL
USING (
  empresa_id IN (
    SELECT empresa_id FROM operadores WHERE id = auth.uid()
  )
  OR
  empresa_id IN (
    SELECT empresa_id FROM company_users WHERE user_id = auth.uid()
  )
  OR
  id = auth.uid() -- Permite o próprio usuário ver seus dados
);

-- ===========================================
-- 5. HABILITAR RLS NA TABELA CAIXAS
-- ===========================================

ALTER TABLE caixas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Caixas: acesso por empresa" ON caixas;
DROP POLICY IF EXISTS "Caixas: acesso total" ON caixas;

CREATE POLICY "Caixas: acesso por empresa" ON caixas
FOR ALL
USING (
  empresa_id IN (
    SELECT empresa_id FROM operadores WHERE id = auth.uid()
  )
  OR
  empresa_id IN (
    SELECT empresa_id FROM company_users WHERE user_id = auth.uid()
  )
);

-- ===========================================
-- 6. HABILITAR RLS NA TABELA FORMAS_PAGAMENTO
-- ===========================================

ALTER TABLE formas_pagamento ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Formas pagamento: acesso por empresa" ON formas_pagamento;
DROP POLICY IF EXISTS "Formas pagamento: acesso total" ON formas_pagamento;

CREATE POLICY "Formas pagamento: acesso por empresa" ON formas_pagamento
FOR ALL
USING (
  empresa_id IN (
    SELECT empresa_id FROM operadores WHERE id = auth.uid()
  )
  OR
  empresa_id IN (
    SELECT empresa_id FROM company_users WHERE user_id = auth.uid()
  )
);

-- ===========================================
-- 7. HABILITAR RLS NA TABELA EMPRESAS
-- ===========================================

ALTER TABLE empresas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Empresas: acesso próprio" ON empresas;
DROP POLICY IF EXISTS "Allow public read empresas" ON empresas;
DROP POLICY IF EXISTS "Empresas: acesso total" ON empresas;

CREATE POLICY "Empresas: acesso próprio" ON empresas
FOR ALL
USING (
  id IN (
    SELECT empresa_id FROM operadores WHERE id = auth.uid()
  )
  OR
  id IN (
    SELECT empresa_id FROM company_users WHERE user_id = auth.uid()
  )
);

-- ===========================================
-- VERIFICAÇÃO FINAL
-- ===========================================

-- Verificar status do RLS nas tabelas principais
SELECT 
  schemaname, 
  tablename, 
  rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('produtos', 'vendas', 'operadores', 'caixas', 'formas_pagamento', 'empresas', 'clientes', 'fornecedores')
ORDER BY tablename;
