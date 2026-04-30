-- =====================================================
-- SCRIPT DE CORREÇÃO DE ESTOQUE
-- Remove duplicados e recalcula saldos
-- Unidade 01: a partir de 31/01/2026
-- Unidade 02: a partir de 14/02/2026
-- =====================================================

-- 1. IDENTIFICAR FILIAIS
SELECT 'FILIAIS ENVOLVIDAS:' as info;
SELECT id, codigo, nome FROM filiais WHERE codigo IN ('001', '002', '01', '02', '1', '2') ORDER BY codigo;

-- 2. IDENTIFICAR MOVIMENTOS DUPLICADOS (mesma nota, mesmo produto, mesmo tipo, mesma data)
SELECT '--- MOVIMENTOS DUPLICADOS IDENTIFICADOS ---' as info;

WITH duplicados AS (
  SELECT 
    eh.id,
    eh.filial_id,
    eh.produto_id,
    eh.tipo,
    eh.quantidade,
    eh.observacao,
    eh.created_at,
    ROW_NUMBER() OVER (
      PARTITION BY eh.filial_id, eh.produto_id, eh.tipo, eh.quantidade, eh.observacao, DATE(eh.created_at)
      ORDER BY eh.created_at ASC
    ) as rn
  FROM estoque_historico eh
  JOIN filiais f ON f.id = eh.filial_id
  WHERE (
    (f.codigo IN ('001', '01', '1') AND eh.created_at >= '2026-01-31')
    OR
    (f.codigo IN ('002', '02', '2') AND eh.created_at >= '2026-02-14')
  )
)
SELECT 
  d.id,
  f.codigo as filial,
  p.codigo as produto_codigo,
  p.descricao as produto,
  d.tipo,
  d.quantidade,
  d.observacao,
  d.created_at,
  d.rn as numero_ocorrencia
FROM duplicados d
JOIN filiais f ON f.id = d.filial_id
JOIN produtos p ON p.id = d.produto_id
WHERE d.rn > 1
ORDER BY d.filial_id, d.produto_id, d.created_at
LIMIT 100;

-- 3. CONTAR DUPLICADOS POR FILIAL
SELECT '--- CONTAGEM DE DUPLICADOS POR FILIAL ---' as info;

WITH duplicados AS (
  SELECT 
    eh.id,
    eh.filial_id,
    ROW_NUMBER() OVER (
      PARTITION BY eh.filial_id, eh.produto_id, eh.tipo, eh.quantidade, eh.observacao, DATE(eh.created_at)
      ORDER BY eh.created_at ASC
    ) as rn
  FROM estoque_historico eh
  JOIN filiais f ON f.id = eh.filial_id
  WHERE (
    (f.codigo IN ('001', '01', '1') AND eh.created_at >= '2026-01-31')
    OR
    (f.codigo IN ('002', '02', '2') AND eh.created_at >= '2026-02-14')
  )
)
SELECT 
  f.codigo as filial,
  f.nome,
  COUNT(*) as total_duplicados_a_remover
FROM duplicados d
JOIN filiais f ON f.id = d.filial_id
WHERE d.rn > 1
GROUP BY f.id, f.codigo, f.nome;

-- 4. REMOVER MOVIMENTOS DUPLICADOS (mantendo apenas o primeiro de cada grupo)
SELECT '--- REMOVENDO DUPLICADOS ---' as info;

WITH duplicados AS (
  SELECT 
    eh.id,
    eh.filial_id,
    ROW_NUMBER() OVER (
      PARTITION BY eh.filial_id, eh.produto_id, eh.tipo, eh.quantidade, eh.observacao, DATE(eh.created_at)
      ORDER BY eh.created_at ASC
    ) as rn
  FROM estoque_historico eh
  JOIN filiais f ON f.id = eh.filial_id
  WHERE (
    (f.codigo IN ('001', '01', '1') AND eh.created_at >= '2026-01-31')
    OR
    (f.codigo IN ('002', '02', '2') AND eh.created_at >= '2026-02-14')
  )
)
DELETE FROM estoque_historico
WHERE id IN (SELECT id FROM duplicados WHERE rn > 1);

SELECT 'Duplicados removidos com sucesso!' as resultado;

-- 5. RECALCULAR SALDOS DE ESTOQUE PARA CADA PRODUTO/FILIAL
SELECT '--- RECALCULANDO SALDOS ---' as info;

-- Criar tabela temporária com saldos calculados
WITH saldos_calculados AS (
  SELECT 
    eh.filial_id,
    eh.produto_id,
    SUM(eh.quantidade) as saldo_calculado
  FROM estoque_historico eh
  JOIN filiais f ON f.id = eh.filial_id
  WHERE f.codigo IN ('001', '002', '01', '02', '1', '2')
  GROUP BY eh.filial_id, eh.produto_id
)
SELECT 
  f.codigo as filial,
  p.codigo as produto_codigo,
  p.descricao as produto,
  ef.quantidade as estoque_atual,
  sc.saldo_calculado as estoque_correto,
  (ef.quantidade - sc.saldo_calculado) as diferenca
FROM saldos_calculados sc
JOIN estoque_filiais ef ON ef.filial_id = sc.filial_id AND ef.produto_id = sc.produto_id
JOIN filiais f ON f.id = sc.filial_id
JOIN produtos p ON p.id = sc.produto_id
WHERE ef.quantidade != sc.saldo_calculado
ORDER BY ABS(ef.quantidade - sc.saldo_calculado) DESC
LIMIT 50;

-- 6. ATUALIZAR ESTOQUE_FILIAIS COM SALDOS CORRETOS
SELECT '--- ATUALIZANDO ESTOQUE_FILIAIS ---' as info;

WITH saldos_calculados AS (
  SELECT 
    eh.filial_id,
    eh.produto_id,
    SUM(eh.quantidade) as saldo_calculado
  FROM estoque_historico eh
  JOIN filiais f ON f.id = eh.filial_id
  WHERE f.codigo IN ('001', '002', '01', '02', '1', '2')
  GROUP BY eh.filial_id, eh.produto_id
)
UPDATE estoque_filiais ef
SET quantidade = sc.saldo_calculado
FROM saldos_calculados sc
WHERE ef.filial_id = sc.filial_id 
  AND ef.produto_id = sc.produto_id
  AND ef.quantidade != sc.saldo_calculado;

SELECT 'Saldos de estoque atualizados com sucesso!' as resultado;

-- 7. VERIFICAÇÃO FINAL - Produto TRAVESSEIROS BOB SIMPLES
SELECT '--- VERIFICAÇÃO FINAL - TRAVESSEIROS BOB SIMPLES ---' as info;

SELECT 
  f.codigo as filial,
  f.nome as filial_nome,
  p.codigo as produto_codigo,
  p.descricao as produto,
  ef.quantidade as estoque_atual,
  (SELECT SUM(quantidade) FROM estoque_historico WHERE filial_id = ef.filial_id AND produto_id = ef.produto_id) as saldo_historico
FROM estoque_filiais ef
JOIN filiais f ON f.id = ef.filial_id
JOIN produtos p ON p.id = ef.produto_id
WHERE p.codigo = '43474'
ORDER BY f.codigo;

SELECT '--- CORREÇÃO CONCLUÍDA ---' as info;
