-- Criar tabela subgrupos (subgrupos/categorias de produtos)
CREATE TABLE IF NOT EXISTS public.subgrupos (
  id BIGSERIAL PRIMARY KEY,
  codigo INTEGER UNIQUE NOT NULL,
  descricao TEXT NOT NULL,
  grupo_id BIGINT REFERENCES public.grupos(id) ON DELETE SET NULL,
  secao_id BIGINT REFERENCES public.secoes(id) ON DELETE SET NULL,
  ordem INTEGER DEFAULT 0,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Criar índices
CREATE INDEX IF NOT EXISTS idx_subgrupos_codigo ON public.subgrupos(codigo);
CREATE INDEX IF NOT EXISTS idx_subgrupos_grupo_id ON public.subgrupos(grupo_id);
CREATE INDEX IF NOT EXISTS idx_subgrupos_secao_id ON public.subgrupos(secao_id);
CREATE INDEX IF NOT EXISTS idx_subgrupos_ativo ON public.subgrupos(ativo);
CREATE INDEX IF NOT EXISTS idx_subgrupos_descricao ON public.subgrupos(descricao);

-- Habilitar RLS
ALTER TABLE public.subgrupos ENABLE ROW LEVEL SECURITY;

-- Políticas RLS
DROP POLICY IF EXISTS "Permitir leitura para todos" ON public.subgrupos;
CREATE POLICY "Permitir leitura para todos" 
ON public.subgrupos FOR SELECT 
TO authenticated 
USING (true);

DROP POLICY IF EXISTS "Permitir inserção para autenticados" ON public.subgrupos;
CREATE POLICY "Permitir inserção para autenticados" 
ON public.subgrupos FOR INSERT 
TO authenticated 
WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir atualização para autenticados" ON public.subgrupos;
CREATE POLICY "Permitir atualização para autenticados" 
ON public.subgrupos FOR UPDATE 
TO authenticated 
USING (true);

DROP POLICY IF EXISTS "Permitir exclusão para autenticados" ON public.subgrupos;
CREATE POLICY "Permitir exclusão para autenticados" 
ON public.subgrupos FOR DELETE 
TO authenticated 
USING (true);

-- Inserir alguns registros de exemplo
INSERT INTO public.subgrupos (codigo, descricao, grupo_id, secao_id, ordem, ativo) VALUES
(1, 'ARROZ E FEIJÃO', 1, 1, 1, true),
(2, 'MASSAS', 1, 1, 2, true),
(3, 'REFRIGERANTES', 2, 2, 1, true),
(4, 'SUCOS', 2, 2, 2, true)
ON CONFLICT (codigo) DO NOTHING;
