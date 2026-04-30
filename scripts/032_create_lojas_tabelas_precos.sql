-- Criar tabela de Tabelas de Preços
CREATE TABLE IF NOT EXISTS public.tabelas_precos (
  id BIGSERIAL PRIMARY KEY,
  codigo INTEGER UNIQUE NOT NULL,
  nome TEXT NOT NULL,
  descricao TEXT,
  percentual_acrescimo DECIMAL(10,2) DEFAULT 0,
  percentual_desconto DECIMAL(10,2) DEFAULT 0,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Criar tabela de Lojas do Grupo
CREATE TABLE IF NOT EXISTS public.lojas_grupo (
  id BIGSERIAL PRIMARY KEY,
  codigo INTEGER UNIQUE NOT NULL,
  nome TEXT NOT NULL,
  tabela_preco_id BIGINT REFERENCES public.tabelas_precos(id),
  grupo_empresarial_id BIGINT REFERENCES public.grupos_empresariais(id),
  endereco TEXT,
  numero TEXT,
  bairro TEXT,
  cidade TEXT,
  estado TEXT,
  cep TEXT,
  telefone TEXT,
  email TEXT,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Criar índices
CREATE INDEX IF NOT EXISTS idx_tabelas_precos_codigo ON public.tabelas_precos(codigo);
CREATE INDEX IF NOT EXISTS idx_tabelas_precos_ativo ON public.tabelas_precos(ativo);
CREATE INDEX IF NOT EXISTS idx_lojas_grupo_codigo ON public.lojas_grupo(codigo);
CREATE INDEX IF NOT EXISTS idx_lojas_grupo_tabela_preco ON public.lojas_grupo(tabela_preco_id);
CREATE INDEX IF NOT EXISTS idx_lojas_grupo_ativo ON public.lojas_grupo(ativo);

-- Habilitar RLS
ALTER TABLE public.tabelas_precos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lojas_grupo ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para tabelas_precos
DROP POLICY IF EXISTS "Permitir leitura para todos" ON public.tabelas_precos;
CREATE POLICY "Permitir leitura para todos" 
ON public.tabelas_precos FOR SELECT 
TO authenticated 
USING (true);

DROP POLICY IF EXISTS "Permitir inserção para autenticados" ON public.tabelas_precos;
CREATE POLICY "Permitir inserção para autenticados" 
ON public.tabelas_precos FOR INSERT 
TO authenticated 
WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir atualização para autenticados" ON public.tabelas_precos;
CREATE POLICY "Permitir atualização para autenticados" 
ON public.tabelas_precos FOR UPDATE 
TO authenticated 
USING (true);

DROP POLICY IF EXISTS "Permitir exclusão para autenticados" ON public.tabelas_precos;
CREATE POLICY "Permitir exclusão para autenticados" 
ON public.tabelas_precos FOR DELETE 
TO authenticated 
USING (true);

-- Políticas RLS para lojas_grupo
DROP POLICY IF EXISTS "Permitir leitura para todos" ON public.lojas_grupo;
CREATE POLICY "Permitir leitura para todos" 
ON public.lojas_grupo FOR SELECT 
TO authenticated 
USING (true);

DROP POLICY IF EXISTS "Permitir inserção para autenticados" ON public.lojas_grupo;
CREATE POLICY "Permitir inserção para autenticados" 
ON public.lojas_grupo FOR INSERT 
TO authenticated 
WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir atualização para autenticados" ON public.lojas_grupo;
CREATE POLICY "Permitir atualização para autenticados" 
ON public.lojas_grupo FOR UPDATE 
TO authenticated 
USING (true);

DROP POLICY IF EXISTS "Permitir exclusão para autenticados" ON public.lojas_grupo;
CREATE POLICY "Permitir exclusão para autenticados" 
ON public.lojas_grupo FOR DELETE 
TO authenticated 
USING (true);

-- Inserir tabelas de preços de exemplo
INSERT INTO public.tabelas_precos (codigo, nome, descricao, percentual_acrescimo, ativo) VALUES
(1, 'TABELA PADRÃO', 'Tabela de preços padrão sem acréscimos ou descontos', 0, true),
(2, 'TABELA ATACADO', 'Tabela com desconto de 10% para vendas no atacado', -10, true),
(3, 'TABELA VAREJO PREMIUM', 'Tabela com acréscimo de 15% para loja premium', 15, true),
(4, 'TABELA PROMOÇÃO', 'Tabela com desconto de 20% para campanhas promocionais', -20, true)
ON CONFLICT (codigo) DO NOTHING;

-- Inserir lojas de exemplo
INSERT INTO public.lojas_grupo (codigo, nome, tabela_preco_id, ativo) VALUES
(1, 'LOJA 01 - MATRIZ', 1, true),
(2, 'LOJA 02 - FILIAL CENTRO', 2, true),
(3, 'LOJA 03 - FILIAL SHOPPING', 3, true)
ON CONFLICT (codigo) DO NOTHING;
