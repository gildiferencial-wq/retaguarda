-- Adicionar coluna acesso_fechamento_mensal na tabela usuarios_sistema
ALTER TABLE usuarios_sistema 
ADD COLUMN IF NOT EXISTS acesso_fechamento_mensal BOOLEAN DEFAULT false;

-- Adicionar coluna acesso_fechamento_mensal na tabela usuarios_sistema_completo
ALTER TABLE usuarios_sistema_completo 
ADD COLUMN IF NOT EXISTS acesso_fechamento_mensal BOOLEAN DEFAULT false;
