-- Criar tabela de grupos empresariais
CREATE TABLE IF NOT EXISTS public.grupos_empresariais (
  id BIGSERIAL PRIMARY KEY,
  codigo INTEGER UNIQUE NOT NULL,
  nome TEXT NOT NULL,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Criar índices
CREATE INDEX IF NOT EXISTS idx_grupos_empresariais_codigo ON public.grupos_empresariais(codigo);
CREATE INDEX IF NOT EXISTS idx_grupos_empresariais_nome ON public.grupos_empresariais(nome);
CREATE INDEX IF NOT EXISTS idx_grupos_empresariais_ativo ON public.grupos_empresariais(ativo);

-- Habilitar RLS
ALTER TABLE public.grupos_empresariais ENABLE ROW LEVEL SECURITY;

-- Políticas RLS
DROP POLICY IF EXISTS "Permitir leitura para todos" ON public.grupos_empresariais;
CREATE POLICY "Permitir leitura para todos" 
ON public.grupos_empresariais FOR SELECT 
TO authenticated 
USING (true);

DROP POLICY IF EXISTS "Permitir inserção para autenticados" ON public.grupos_empresariais;
CREATE POLICY "Permitir inserção para autenticados" 
ON public.grupos_empresariais FOR INSERT 
TO authenticated 
WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir atualização para autenticados" ON public.grupos_empresariais;
CREATE POLICY "Permitir atualização para autenticados" 
ON public.grupos_empresariais FOR UPDATE 
TO authenticated 
USING (true);

DROP POLICY IF EXISTS "Permitir exclusão para autenticados" ON public.grupos_empresariais;
CREATE POLICY "Permitir exclusão para autenticados" 
ON public.grupos_empresariais FOR DELETE 
TO authenticated 
USING (true);

-- Adicionar campo grupo_empresarial_id na tabela empresas se não existir
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'empresas' AND column_name = 'grupo_empresarial_id'
  ) THEN
    ALTER TABLE public.empresas 
    ADD COLUMN grupo_empresarial_id BIGINT REFERENCES public.grupos_empresariais(id);
    
    CREATE INDEX idx_empresas_grupo_empresarial ON public.empresas(grupo_empresarial_id);
  END IF;
END $$;

-- Inserir alguns registros de exemplo
INSERT INTO public.grupos_empresariais (codigo, nome, ativo) VALUES
(1, 'GRUPO CARAIBEIRAS', true),
(2, 'GRUPO 3 MARIAS', true)
ON CONFLICT (codigo) DO NOTHING;
