-- Script Essencial - Apenas o necessário para o sistema funcionar
-- Execute apenas se necessário

-- 1. Atualizar operador para GERENTE com permissões completas
UPDATE operadores 
SET 
  nivel_acesso = 'GERENTE',
  ativo = true
WHERE email = 'gibasah@outlook.com';

-- Mensagem de confirmação
DO $$
BEGIN
  RAISE NOTICE '✓ Operador gibasah@outlook.com promovido a GERENTE';
END $$;
