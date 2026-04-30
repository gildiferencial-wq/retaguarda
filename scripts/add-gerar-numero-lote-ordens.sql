-- Adicionar coluna gerar_numero_lote na tabela ordens_producao
-- Esta coluna indica se ao finalizar a ordem, deve gerar um numero de lote para a entrada do produto

ALTER TABLE ordens_producao ADD COLUMN IF NOT EXISTS gerar_numero_lote BOOLEAN DEFAULT false;

-- Adicionar coluna numero_lote para armazenar o lote gerado
ALTER TABLE ordens_producao ADD COLUMN IF NOT EXISTS numero_lote VARCHAR(50);

-- Comentarios
COMMENT ON COLUMN ordens_producao.gerar_numero_lote IS 'Se marcado, gera numero de lote na entrada do produto acabado';
COMMENT ON COLUMN ordens_producao.numero_lote IS 'Numero do lote gerado (formato: OP + numero da ordem + data)';
