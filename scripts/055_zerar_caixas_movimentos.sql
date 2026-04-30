-- Script para zerar caixas e movimentos
-- Mantém as vendas registradas

-- Desabilitar triggers temporariamente para evitar problemas
SET session_replication_role = 'replica';

-- 1. Remover referência das vendas aos caixas (manter vendas, apenas desvincula)
UPDATE vendas SET caixa_id = NULL WHERE caixa_id IS NOT NULL;

-- 2. Deletar todas as tabelas relacionadas a caixa/movimentos
DELETE FROM tesouraria;
DELETE FROM operadores_diferencas;
DELETE FROM caixas_fechamentos;
DELETE FROM movimentos_cobranca;
DELETE FROM movimentos_caixa;
DELETE FROM sangrias;
DELETE FROM ocorrencias WHERE caixa_id IS NOT NULL;
DELETE FROM caixas;

-- Reabilitar triggers
SET session_replication_role = 'origin';

-- Confirmar execução
SELECT 'Limpeza concluída! Caixas e movimentos zerados. Vendas mantidas.' as resultado;
