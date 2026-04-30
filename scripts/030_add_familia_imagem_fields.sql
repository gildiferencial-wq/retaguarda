-- Adiciona campos de imagem na tabela familias_produtos
-- Permite upload de foto e aplicação em todos os produtos da família

-- Adicionar campo imagem_url
ALTER TABLE familias_produtos 
ADD COLUMN IF NOT EXISTS imagem_url TEXT;

-- Adicionar campo para controle de aplicação da imagem aos produtos
ALTER TABLE familias_produtos 
ADD COLUMN IF NOT EXISTS aplicar_imagem_produtos BOOLEAN DEFAULT FALSE;

-- Comentários
COMMENT ON COLUMN familias_produtos.imagem_url IS 'URL da imagem da família';
COMMENT ON COLUMN familias_produtos.aplicar_imagem_produtos IS 'Se marcado, a imagem será aplicada a todos os produtos desta família';

-- Índice para busca por família nos produtos
CREATE INDEX IF NOT EXISTS idx_produtos_familia_id ON produtos(familia_id);
