-- Criar tabela familias_produtos
CREATE TABLE IF NOT EXISTS public.familias_produtos (
  id BIGSERIAL PRIMARY KEY,
  codigo INTEGER UNIQUE NOT NULL,
  descricao TEXT NOT NULL,
  ordem INTEGER DEFAULT 0,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Criar índices
CREATE INDEX IF NOT EXISTS idx_familias_produtos_codigo ON public.familias_produtos(codigo);
CREATE INDEX IF NOT EXISTS idx_familias_produtos_ativo ON public.familias_produtos(ativo);
CREATE INDEX IF NOT EXISTS idx_familias_produtos_descricao ON public.familias_produtos(descricao);

-- Habilitar RLS
ALTER TABLE public.familias_produtos ENABLE ROW LEVEL SECURITY;

-- Políticas RLS
DROP POLICY IF EXISTS "Permitir leitura para todos" ON public.familias_produtos;
CREATE POLICY "Permitir leitura para todos" 
ON public.familias_produtos FOR SELECT 
TO authenticated 
USING (true);

DROP POLICY IF EXISTS "Permitir inserção para autenticados" ON public.familias_produtos;
CREATE POLICY "Permitir inserção para autenticados" 
ON public.familias_produtos FOR INSERT 
TO authenticated 
WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir atualização para autenticados" ON public.familias_produtos;
CREATE POLICY "Permitir atualização para autenticados" 
ON public.familias_produtos FOR UPDATE 
TO authenticated 
USING (true);

DROP POLICY IF EXISTS "Permitir exclusão para autenticados" ON public.familias_produtos;
CREATE POLICY "Permitir exclusão para autenticados" 
ON public.familias_produtos FOR DELETE 
TO authenticated 
USING (true);

-- Inserir registros de exemplo
INSERT INTO public.familias_produtos (codigo, descricao, ordem, ativo) VALUES
(1, 'TANG - REFRESCO EM PÓ', 1, true),
(2, 'COCA-COLA - REFRIGERANTES', 2, true),
(3, 'DANONE - IOGURTES', 3, true),
(4, 'NESTLÉ - CHOCOLATES', 4, true),
(5, 'OMO - SABÃO EM PÓ', 5, true)
ON CONFLICT (codigo) DO NOTHING;

-- Adicionar campo familia_id na tabela produtos (se ainda não existir)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'produtos' AND column_name = 'familia_id'
  ) THEN
    ALTER TABLE public.produtos ADD COLUMN familia_id BIGINT REFERENCES public.familias_produtos(id);
    CREATE INDEX idx_produtos_familia_id ON public.produtos(familia_id);
  END IF;
END $$;

-- Função para atualizar preços em massa quando um produto de família é alterado
CREATE OR REPLACE FUNCTION atualizar_precos_familia()
RETURNS TRIGGER AS $$
BEGIN
  -- Se o preço de venda mudou e o produto tem família
  IF NEW.preco_venda IS DISTINCT FROM OLD.preco_venda AND NEW.familia_id IS NOT NULL THEN
    -- Atualizar todos os outros produtos da mesma família
    UPDATE produtos 
    SET preco_venda = NEW.preco_venda,
        updated_at = NOW()
    WHERE familia_id = NEW.familia_id 
      AND id != NEW.id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para atualizar preços automaticamente
DROP TRIGGER IF EXISTS trigger_atualizar_precos_familia ON produtos;
CREATE TRIGGER trigger_atualizar_precos_familia
  AFTER UPDATE ON produtos
  FOR EACH ROW
  EXECUTE FUNCTION atualizar_precos_familia();
