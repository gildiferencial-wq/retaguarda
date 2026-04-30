-- Adicionar coluna apontamento_final na tabela fichas_tecnicas_insumos
-- Esta coluna indica se o insumo deve ter a quantidade informada na finalização da ordem de produção

ALTER TABLE fichas_tecnicas_insumos
ADD COLUMN IF NOT EXISTS apontamento_final BOOLEAN DEFAULT false;

COMMENT ON COLUMN fichas_tecnicas_insumos.apontamento_final IS 'Se true, a quantidade será informada na finalização da ordem de produção, não na ficha técnica';
