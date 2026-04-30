-- Adicionar campo acesso_todas_filiais na tabela usuarios_sistema_completo
ALTER TABLE usuarios_sistema_completo 
ADD COLUMN IF NOT EXISTS acesso_todas_filiais BOOLEAN DEFAULT FALSE;

-- Comentário explicativo
COMMENT ON COLUMN usuarios_sistema_completo.acesso_todas_filiais IS 'Se TRUE, usuário tem acesso a todas as filiais da empresa';
