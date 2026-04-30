-- Adicionar campo para acesso ao painel financeiro (gerentes/diretores)
ALTER TABLE usuarios_sistema_completo 
ADD COLUMN IF NOT EXISTS acesso_painel_financeiro BOOLEAN DEFAULT false;

-- Adicionar campo para senha especial do painel financeiro
ALTER TABLE usuarios_sistema_completo 
ADD COLUMN IF NOT EXISTS senha_painel_financeiro VARCHAR(255);

-- Comentário explicativo
COMMENT ON COLUMN usuarios_sistema_completo.acesso_painel_financeiro IS 'Se marcado, usuário tem acesso ao Painel Financeiro (gerentes/diretores)';
COMMENT ON COLUMN usuarios_sistema_completo.senha_painel_financeiro IS 'Senha especial para acesso ao Painel Financeiro';
