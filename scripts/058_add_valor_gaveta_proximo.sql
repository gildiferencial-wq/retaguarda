-- Adicionar campo para guardar valor deixado na gaveta para o próximo operador
ALTER TABLE caixas_fechamentos 
ADD COLUMN IF NOT EXISTS valor_gaveta_proximo numeric DEFAULT 0;

-- Adicionar campo para registrar diferença no valor inicial
ALTER TABLE caixas 
ADD COLUMN IF NOT EXISTS valor_gaveta_anterior numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS divergencia_abertura boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS valor_abertura_esperado numeric DEFAULT 0;

-- Atualizar tabela ocorrencias para incluir tipos relacionados
-- A tabela ocorrencias já existe, apenas vamos usar com tipo 'DIVERGENCIA_ABERTURA'
