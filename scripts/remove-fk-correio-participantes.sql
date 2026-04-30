-- Remove a foreign key constraint que impede inserir IDs de usuarios_sistema e company_users
-- A tabela correio_participantes.operador_id atualmente referencia apenas a tabela operadores
-- Mas precisamos permitir IDs de usuarios_sistema e company_users também

ALTER TABLE correio_participantes DROP CONSTRAINT IF EXISTS correio_participantes_operador_id_fkey;

-- Também vamos remover FK de outras tabelas do correio que podem ter o mesmo problema
ALTER TABLE correio_mensagens DROP CONSTRAINT IF EXISTS correio_mensagens_remetente_id_fkey;
ALTER TABLE correio_leituras DROP CONSTRAINT IF EXISTS correio_leituras_operador_id_fkey;
ALTER TABLE correio_notificacoes DROP CONSTRAINT IF EXISTS correio_notificacoes_operador_id_fkey;
ALTER TABLE correio_conversas DROP CONSTRAINT IF EXISTS correio_conversas_criado_por_fkey;
