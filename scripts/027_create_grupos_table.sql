-- Criar tabela grupos (grupos/segmentos de produtos)
CREATE TABLE IF NOT EXISTS public.grupos (
  id BIGSERIAL PRIMARY KEY,
  codigo INTEGER UNIQUE NOT NULL,
  descricao TEXT NOT NULL,
  margem_grupo DECIMAL(10,2) DEFAULT 0,
  plano_contas TEXT,
  ordem INTEGER DEFAULT 0,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Criar índices
CREATE INDEX IF NOT EXISTS idx_grupos_codigo ON public.grupos(codigo);
CREATE INDEX IF NOT EXISTS idx_grupos_ativo ON public.grupos(ativo);
CREATE INDEX IF NOT EXISTS idx_grupos_descricao ON public.grupos(descricao);

-- Habilitar RLS
ALTER TABLE public.grupos ENABLE ROW LEVEL SECURITY;

-- Políticas RLS
DROP POLICY IF EXISTS "Permitir leitura para todos" ON public.grupos;
CREATE POLICY "Permitir leitura para todos" 
ON public.grupos FOR SELECT 
TO authenticated 
USING (true);

DROP POLICY IF EXISTS "Permitir inserção para autenticados" ON public.grupos;
CREATE POLICY "Permitir inserção para autenticados" 
ON public.grupos FOR INSERT 
TO authenticated 
WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir atualização para autenticados" ON public.grupos;
CREATE POLICY "Permitir atualização para autenticados" 
ON public.grupos FOR UPDATE 
TO authenticated 
USING (true);

DROP POLICY IF EXISTS "Permitir exclusão para autenticados" ON public.grupos;
CREATE POLICY "Permitir exclusão para autenticados" 
ON public.grupos FOR DELETE 
TO authenticated 
USING (true);

-- Inserir alguns registros de exemplo
INSERT INTO public.grupos (codigo, descricao, margem_grupo, ordem, ativo) VALUES
(101, 'AMARIAS CONFECÇÕES LTDA', 15.00, 1, true),
(102, 'BEBIDAS ALCOOLICAS', 20.00, 2, true),
(103, 'CEREAIS E GRAOS', 10.00, 3, true),
(104, 'DERIVADOS DE LEITE', 12.00, 4, true),
(105, 'ENLATADOS', 18.00, 5, true)
ON CONFLICT (codigo) DO NOTHING;
