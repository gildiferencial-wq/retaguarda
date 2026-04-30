-- Adicionar coluna nivel na tabela operadores
-- Niveis: OPERADOR, SUPERVISOR, GERENTE

DO $$ 
BEGIN
  -- Adicionar coluna nivel se nao existir
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'operadores' AND column_name = 'nivel'
  ) THEN
    ALTER TABLE operadores ADD COLUMN nivel VARCHAR(20) DEFAULT 'OPERADOR';
  END IF;
END $$;

-- Atualizar operadores existentes para nivel OPERADOR se estiver nulo
UPDATE operadores SET nivel = 'OPERADOR' WHERE nivel IS NULL;

-- Criar indice para facilitar buscas
CREATE INDEX IF NOT EXISTS idx_operadores_nivel ON operadores(nivel);

-- Adicionar comentario na coluna
COMMENT ON COLUMN operadores.nivel IS 'Nivel do operador: OPERADOR, SUPERVISOR ou GERENTE';
