-- Criar tabela de unidades de medida
CREATE TABLE IF NOT EXISTS public.unidades (
  id BIGSERIAL PRIMARY KEY,
  codigo INTEGER UNIQUE NOT NULL,
  sigla VARCHAR(10) NOT NULL,
  descricao TEXT NOT NULL,
  tipo_unidade VARCHAR(20) NOT NULL CHECK (tipo_unidade IN ('QUANTIDADES', 'PESOS', 'MEDIDAS', 'LIQUIDOS')),
  fator_conversao DECIMAL(10,4) DEFAULT 1,
  ordem INTEGER DEFAULT 0,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Criar índices
CREATE INDEX IF NOT EXISTS idx_unidades_codigo ON public.unidades(codigo);
CREATE INDEX IF NOT EXISTS idx_unidades_sigla ON public.unidades(sigla);
CREATE INDEX IF NOT EXISTS idx_unidades_tipo ON public.unidades(tipo_unidade);
CREATE INDEX IF NOT EXISTS idx_unidades_ativo ON public.unidades(ativo);

-- Habilitar RLS
ALTER TABLE public.unidades ENABLE ROW LEVEL SECURITY;

-- Políticas RLS
DROP POLICY IF EXISTS "Permitir leitura para todos" ON public.unidades;
CREATE POLICY "Permitir leitura para todos" 
ON public.unidades FOR SELECT 
TO authenticated 
USING (true);

DROP POLICY IF EXISTS "Permitir inserção para autenticados" ON public.unidades;
CREATE POLICY "Permitir inserção para autenticados" 
ON public.unidades FOR INSERT 
TO authenticated 
WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir atualização para autenticados" ON public.unidades;
CREATE POLICY "Permitir atualização para autenticados" 
ON public.unidades FOR UPDATE 
TO authenticated 
USING (true);

DROP POLICY IF EXISTS "Permitir exclusão para autenticados" ON public.unidades;
CREATE POLICY "Permitir exclusão para autenticados" 
ON public.unidades FOR DELETE 
TO authenticated 
USING (true);

-- Inserir unidades de exemplo
INSERT INTO public.unidades (codigo, sigla, descricao, tipo_unidade, fator_conversao, ordem, ativo) VALUES
(1, 'UN', 'Unidade', 'QUANTIDADES', 1, 1, true),
(2, 'PC', 'Peça', 'QUANTIDADES', 1, 2, true),
(3, 'CX', 'Caixa', 'QUANTIDADES', 1, 3, true),
(4, 'FD', 'Fardo', 'QUANTIDADES', 1, 4, true),
(5, 'KG', 'Quilograma', 'PESOS', 1, 5, true),
(6, 'G', 'Grama', 'PESOS', 0.001, 6, true),
(7, 'TON', 'Tonelada', 'PESOS', 1000, 7, true),
(8, 'L', 'Litro', 'LIQUIDOS', 1, 8, true),
(9, 'ML', 'Mililitro', 'LIQUIDOS', 0.001, 9, true),
(10, 'M', 'Metro', 'MEDIDAS', 1, 10, true),
(11, 'CM', 'Centímetro', 'MEDIDAS', 0.01, 11, true),
(12, 'M²', 'Metro Quadrado', 'MEDIDAS', 1, 12, true)
ON CONFLICT (codigo) DO NOTHING;
