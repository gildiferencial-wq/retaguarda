-- =====================================================
-- SCRIPT PARA CORRIGIR TRANSFERENCIAS RECEBIDAS
-- Cria movimentos de ENTRADA que estao faltando
-- =====================================================

-- 1. Primeiro vamos verificar as transferencias RECEBIDAS
SELECT 
  t.id,
  t.numero_requisicao,
  t.status,
  t.filial_destino_id,
  t.data_recebimento,
  (SELECT COUNT(*) FROM transferencias_filiais_itens ti WHERE ti.transferencia_id = t.id) as total_itens
FROM transferencias_filiais t
WHERE t.status = 'RECEBIDO'
ORDER BY t.id;

-- 2. Verificar itens que nao tem movimento de ENTRADA
SELECT 
  ti.transferencia_id,
  ti.produto_codigo,
  ti.produto_descricao,
  ti.quantidade,
  p.id as produto_uuid,
  t.filial_destino_id,
  (SELECT COUNT(*) FROM estoque_historico eh 
   WHERE eh.produto_id = p.id 
   AND eh.filial_id = t.filial_destino_id
   AND eh.tipo = 'ENTRADA'
   AND eh.origem = 'TRANSFERENCIA'
   AND eh.numero_documento = CONCAT('TRANSF-', t.id)) as movimentos_existentes
FROM transferencias_filiais_itens ti
INNER JOIN transferencias_filiais t ON t.id = ti.transferencia_id
INNER JOIN produtos p ON p.codigo = ti.produto_codigo
WHERE t.status = 'RECEBIDO'
ORDER BY ti.transferencia_id, ti.id;

-- 3. Inserir os movimentos de ENTRADA que estao faltando
INSERT INTO estoque_historico (
  id,
  empresa_id,
  filial_id,
  produto_id,
  tipo,
  origem,
  numero_documento,
  quantidade,
  saldo_anterior,
  saldo_posterior,
  observacao,
  created_at
)
SELECT 
  gen_random_uuid(),
  (SELECT empresa_id FROM filiais WHERE id = t.filial_destino_id),
  t.filial_destino_id,
  p.id,
  'ENTRADA',
  'TRANSFERENCIA',
  CONCAT('TRANSF-', t.id),
  ti.quantidade,
  COALESCE((SELECT ef.quantidade FROM estoque_filiais ef WHERE ef.produto_id = p.id AND ef.filial_id = t.filial_destino_id), 0),
  COALESCE((SELECT ef.quantidade FROM estoque_filiais ef WHERE ef.produto_id = p.id AND ef.filial_id = t.filial_destino_id), 0) + ti.quantidade,
  CONCAT('Correcao automatica - Transferencia #', t.numero_requisicao, ' de ', (SELECT codigo FROM filiais WHERE id = t.filial_origem_id)),
  COALESCE(t.data_recebimento, NOW())
FROM transferencias_filiais_itens ti
INNER JOIN transferencias_filiais t ON t.id = ti.transferencia_id
INNER JOIN produtos p ON p.codigo = ti.produto_codigo
WHERE t.status = 'RECEBIDO'
AND NOT EXISTS (
  SELECT 1 FROM estoque_historico eh 
  WHERE eh.produto_id = p.id 
  AND eh.filial_id = t.filial_destino_id
  AND eh.tipo = 'ENTRADA'
  AND eh.origem = 'TRANSFERENCIA'
  AND eh.numero_documento = CONCAT('TRANSF-', t.id)
);

-- 4. Atualizar o estoque_filiais com as quantidades
INSERT INTO estoque_filiais (
  id,
  empresa_id,
  filial_id,
  produto_id,
  quantidade,
  created_at,
  updated_at
)
SELECT 
  gen_random_uuid(),
  (SELECT empresa_id FROM filiais WHERE id = t.filial_destino_id),
  t.filial_destino_id,
  p.id,
  ti.quantidade,
  NOW(),
  NOW()
FROM transferencias_filiais_itens ti
INNER JOIN transferencias_filiais t ON t.id = ti.transferencia_id
INNER JOIN produtos p ON p.codigo = ti.produto_codigo
WHERE t.status = 'RECEBIDO'
AND NOT EXISTS (
  SELECT 1 FROM estoque_filiais ef 
  WHERE ef.produto_id = p.id 
  AND ef.filial_id = t.filial_destino_id
)
ON CONFLICT DO NOTHING;

-- 5. Atualizar quantidade para registros existentes
WITH itens_para_somar AS (
  SELECT 
    p.id as produto_uuid,
    t.filial_destino_id,
    (SELECT empresa_id FROM filiais WHERE id = t.filial_destino_id) as empresa_id,
    SUM(ti.quantidade) as quantidade_total
  FROM transferencias_filiais_itens ti
  INNER JOIN transferencias_filiais t ON t.id = ti.transferencia_id
  INNER JOIN produtos p ON p.codigo = ti.produto_codigo
  WHERE t.status = 'RECEBIDO'
  AND NOT EXISTS (
    SELECT 1 FROM estoque_historico eh 
    WHERE eh.produto_id = p.id 
    AND eh.filial_id = t.filial_destino_id
    AND eh.tipo = 'ENTRADA'
    AND eh.origem = 'TRANSFERENCIA'
    AND eh.numero_documento LIKE 'TRANSF-%'
    AND eh.created_at >= (t.data_recebimento - INTERVAL '1 hour')
  )
  GROUP BY p.id, t.filial_destino_id
)
UPDATE estoque_filiais ef
SET quantidade = ef.quantidade + ips.quantidade_total,
    updated_at = NOW(),
    data_ultima_entrada = CURRENT_DATE
FROM itens_para_somar ips
WHERE ef.produto_id = ips.produto_uuid
AND ef.filial_id = ips.filial_destino_id;

-- 6. Verificar resultado
SELECT 
  'Movimentos de entrada criados' as descricao,
  COUNT(*) as total
FROM estoque_historico eh
WHERE eh.origem = 'TRANSFERENCIA' 
AND eh.tipo = 'ENTRADA'
AND eh.observacao LIKE 'Correcao automatica%';
