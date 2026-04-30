-- Corrigir constraint de unicidade da tabela tabelas_precos para sistema multicliente
-- Problema: A constraint única está apenas no campo 'codigo', mas deveria ser (empresa_id, codigo)
-- Isso impede que diferentes empresas tenham códigos iguais (ex: todas empresas teriam código 1)

-- 1. Remover a constraint única existente no campo 'codigo'
ALTER TABLE tabelas_precos DROP CONSTRAINT IF EXISTS tabelas_precos_codigo_key;

-- 2. Criar nova constraint única composta (empresa_id, codigo) para permitir
-- que cada empresa tenha seu próprio código 1, 2, 3, etc.
ALTER TABLE tabelas_precos ADD CONSTRAINT tabelas_precos_empresa_codigo_unique UNIQUE (empresa_id, codigo);

-- Confirmar que a constraint foi criada
SELECT conname, contype FROM pg_constraint WHERE conrelid = 'tabelas_precos'::regclass;
