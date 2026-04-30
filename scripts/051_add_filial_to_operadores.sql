-- Adicionar campo filial_id na tabela operadores
ALTER TABLE operadores 
ADD COLUMN IF NOT EXISTS filial_id uuid REFERENCES filiais(id);

-- Adicionar campo auth_user_id para vincular com Supabase Auth
ALTER TABLE operadores 
ADD COLUMN IF NOT EXISTS auth_user_id uuid REFERENCES auth.users(id);

-- Criar índice para melhorar performance de busca
CREATE INDEX IF NOT EXISTS idx_operadores_filial_id ON operadores(filial_id);
CREATE INDEX IF NOT EXISTS idx_operadores_auth_user_id ON operadores(auth_user_id);

-- Comentários
COMMENT ON COLUMN operadores.filial_id IS 'Filial onde o operador trabalha - usado para baixa de estoque';
COMMENT ON COLUMN operadores.auth_user_id IS 'ID do usuário no Supabase Auth para autenticação';
