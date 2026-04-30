-- Corrigir RLS da tabela usuarios_sistema para permitir consultas

-- Primeiro, vamos verificar se existem politicas
DROP POLICY IF EXISTS "Usuarios sistema: leitura por empresa" ON usuarios_sistema;
DROP POLICY IF EXISTS "Usuarios sistema: acesso total" ON usuarios_sistema;

-- Criar politica que permite SELECT para usuarios autenticados
CREATE POLICY "Usuarios sistema: leitura autenticada"
ON usuarios_sistema
FOR SELECT
TO authenticated
USING (true);

-- Criar politica que permite UPDATE para a propria linha
CREATE POLICY "Usuarios sistema: update proprio"
ON usuarios_sistema
FOR UPDATE
TO authenticated
USING (auth_user_id = auth.uid());

-- Verificar se o usuario gil.diferencial@gmail.com existe e tem auth_user_id preenchido
-- SELECT id, nome, email, auth_user_id, empresa_id, ativo, acesso_fechamento_mensal 
-- FROM usuarios_sistema 
-- WHERE email ILIKE '%gil.diferencial%';
