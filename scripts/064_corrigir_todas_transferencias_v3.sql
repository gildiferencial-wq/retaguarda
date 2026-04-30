-- Script para corrigir TODAS as transferencias com status RECEBIDO
-- que nao tiveram os movimentos de ENTRADA registrados no estoque_historico
-- e atualizar o estoque_filiais da filial destino

-- 1. Verificar quais transferencias precisam ser corrigidas
SELECT 
  t.id as transf_id,
  t.numero_requisicao,
  t.status,
  t.filial_destino_id,
  t.data_recebimento,
  (SELECT COUNT(*) FROM transferencias_filiais_itens WHERE transferencia_id = t.id) as total_itens,
  (SELECT COUNT(*) FROM estoque_historico WHERE origem_id = t.id::text::uuid AND tipo = 'ENTRADA') as entradas_registradas
FROM transferencias_filiais t
WHERE t.status = 'RECEBIDO'
ORDER BY t.id;

-- 2. Inserir movimentos de ENTRADA no estoque_historico para itens que nao foram registrados
-- Buscar dados de empresa/filial a partir das filiais
INSERT INTO estoque_historico (
  empresa_id,
  filial_id,
  produto_id,
  quantidade,
  saldo_anterior,
  saldo_posterior,
  origem_id,
  tipo,
  origem,
  numero_documento,
  created_at
)
SELECT 
  f.empresa_id,
  t.filial_destino_id as filial_id,
  (SELECT id FROM produtos WHERE codigo = ti.produto_codigo LIMIT 1) as produto_id,
  ti.quantidade,
  COALESCE(ef.quantidade, 0) as saldo_anterior,
  COALESCE(ef.quantidade, 0) + ti.quantidade as saldo_posterior,
  t.id::text::uuid as origem_id,
  'ENTRADA' as tipo,
  'TRANSFERENCIA' as origem,
  'TRANSF-' || t.numero_requisicao as numero_documento,
  COALESCE(t.data_recebimento, NOW())
FROM transferencias_filiais t
INNER JOIN transferencias_filiais_itens ti ON ti.transferencia_id = t.id
INNER JOIN filiais f ON f.id = t.filial_destino_id
LEFT JOIN produtos p ON p.codigo = ti.produto_codigo
LEFT JOIN estoque_filiais ef ON ef.produto_id = p.id AND ef.filial_id = t.filial_destino_id
WHERE t.status = 'RECEBIDO'
  AND NOT EXISTS (
    SELECT 1 FROM estoque_historico eh 
    WHERE eh.origem_id = t.id::text::uuid 
      AND eh.tipo = 'ENTRADA'
      AND eh.produto_id = p.id
  )
  AND p.id IS NOT NULL;

-- 3. Atualizar estoque_filiais - incrementar quantidade na filial destino
-- Para cada item de transferencia que nao foi processado
WITH itens_para_atualizar AS (
  SELECT 
    f.empresa_id,
    t.filial_destino_id as filial_id,
    p.id as produto_id,
    ti.quantidade,
    ti.preco_custo
  FROM transferencias_filiais t
  INNER JOIN transferencias_filiais_itens ti ON ti.transferencia_id = t.id
  INNER JOIN filiais f ON f.id = t.filial_destino_id
  INNER JOIN produtos p ON p.codigo = ti.produto_codigo
  WHERE t.status = 'RECEBIDO'
    AND NOT EXISTS (
      SELECT 1 FROM estoque_filiais ef2
      WHERE ef2.produto_id = p.id 
        AND ef2.filial_id = t.filial_destino_id
        AND ef2.data_ultima_entrada >= t.data_recebimento::date
    )
)
-- Primeiro, inserir registros que nao existem
INSERT INTO estoque_filiais (empresa_id, filial_id, produto_id, quantidade, custo_medio, data_ultima_entrada, created_at, updated_at)
SELECT 
  ipa.empresa_id,
  ipa.filial_id,
  ipa.produto_id,
  ipa.quantidade,
  COALESCE(ipa.preco_custo, 0),
  CURRENT_DATE,
  NOW(),
  NOW()
FROM itens_para_atualizar ipa
WHERE NOT EXISTS (
  SELECT 1 FROM estoque_filiais ef 
  WHERE ef.produto_id = ipa.produto_id 
    AND ef.filial_id = ipa.filial_id
)
ON CONFLICT (produto_id, filial_id) DO NOTHING;

-- 4. Atualizar quantidade dos registros existentes
UPDATE estoque_filiais ef
SET 
  quantidade = ef.quantidade + sub.quantidade_total,
  data_ultima_entrada = CURRENT_DATE,
  updated_at = NOW()
FROM (
  SELECT 
    p.id as produto_id,
    t.filial_destino_id as filial_id,
    SUM(ti.quantidade) as quantidade_total
  FROM transferencias_filiais t
  INNER JOIN transferencias_filiais_itens ti ON ti.transferencia_id = t.id
  INNER JOIN produtos p ON p.codigo = ti.produto_codigo
  WHERE t.status = 'RECEBIDO'
    AND NOT EXISTS (
      SELECT 1 FROM estoque_historico eh 
      WHERE eh.origem_id = t.id::text::uuid 
        AND eh.tipo = 'ENTRADA'
        AND eh.produto_id = p.id
        AND eh.created_at < NOW() - INTERVAL '1 minute'
    )
  GROUP BY p.id, t.filial_destino_id
) sub
WHERE ef.produto_id = sub.produto_id 
  AND ef.filial_id = sub.filial_id;

-- 5. Verificar resultado
SELECT 
  t.numero_requisicao,
  t.status,
  fo.nome as filial_origem,
  fd.nome as filial_destino,
  (SELECT COUNT(*) FROM transferencias_filiais_itens WHERE transferencia_id = t.id) as total_itens,
  (SELECT COUNT(*) FROM estoque_historico WHERE origem_id = t.id::text::uuid AND tipo = 'ENTRADA') as entradas_apos
FROM transferencias_filiais t
INNER JOIN filiais fo ON fo.id = t.filial_origem_id
INNER JOIN filiais fd ON fd.id = t.filial_destino_id
WHERE t.status = 'RECEBIDO'
ORDER BY t.id;
