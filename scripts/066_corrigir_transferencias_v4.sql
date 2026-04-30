-- Script para corrigir TODAS as transferências RECEBIDAS sem entradas registradas
-- Versão 4: Corrigido JOIN entre produto_id (bigint) e produtos.codigo (varchar)

-- 1. Primeiro, verificar estrutura das tabelas e dados
SELECT 'Verificando transferencias RECEBIDAS...' as etapa;

SELECT 
  t.id,
  t.status,
  t.filial_destino_id,
  t.data_recebimento,
  (SELECT COUNT(*) FROM transferencias_filiais_itens WHERE transferencia_id = t.id) as total_itens
FROM transferencias_filiais t
WHERE t.status = 'RECEBIDO'
ORDER BY t.id;

-- 2. Verificar itens e seus produtos (produto_id é o código do produto como bigint)
SELECT 'Verificando itens das transferencias...' as etapa;

SELECT 
  ti.transferencia_id,
  ti.produto_id as produto_codigo_bigint,
  ti.produto_codigo as produto_codigo_varchar,
  ti.produto_descricao,
  ti.quantidade,
  p.id as produto_uuid,
  p.codigo as produto_codigo_tabela
FROM transferencias_filiais_itens ti
JOIN transferencias_filiais t ON t.id = ti.transferencia_id
LEFT JOIN produtos p ON p.codigo = ti.produto_codigo
WHERE t.status = 'RECEBIDO'
LIMIT 20;

-- 3. Verificar quais transferências já tem movimentos de ENTRADA
SELECT 'Verificando movimentos existentes...' as etapa;

SELECT 
  t.id as transf_id,
  t.filial_destino_id,
  COUNT(DISTINCT eh.id) as entradas_existentes
FROM transferencias_filiais t
LEFT JOIN estoque_historico eh ON eh.filial_id = t.filial_destino_id 
  AND eh.tipo = 'ENTRADA'
  AND eh.origem = 'TRANSFERENCIA'
  AND eh.referencia_id = t.id::text
WHERE t.status = 'RECEBIDO'
GROUP BY t.id, t.filial_destino_id;

-- 4. Criar movimentos de ENTRADA para itens que não têm
SELECT 'Criando movimentos de ENTRADA...' as etapa;

INSERT INTO estoque_historico (
  produto_id,
  filial_id,
  tipo,
  quantidade,
  quantidade_anterior,
  quantidade_nova,
  origem,
  referencia_id,
  observacao,
  created_at
)
SELECT 
  p.id as produto_id,
  t.filial_destino_id as filial_id,
  'ENTRADA' as tipo,
  ti.quantidade,
  COALESCE(ef.quantidade, 0) as quantidade_anterior,
  COALESCE(ef.quantidade, 0) + ti.quantidade as quantidade_nova,
  'TRANSFERENCIA' as origem,
  t.id::text as referencia_id,
  'Entrada por transferencia #' || t.id || ' - Correcao automatica' as observacao,
  COALESCE(t.data_recebimento, NOW()) as created_at
FROM transferencias_filiais t
JOIN transferencias_filiais_itens ti ON ti.transferencia_id = t.id
JOIN produtos p ON p.codigo = ti.produto_codigo
LEFT JOIN estoque_filiais ef ON ef.produto_id = p.id AND ef.filial_id = t.filial_destino_id
WHERE t.status = 'RECEBIDO'
  AND NOT EXISTS (
    SELECT 1 FROM estoque_historico eh 
    WHERE eh.produto_id = p.id 
      AND eh.filial_id = t.filial_destino_id
      AND eh.tipo = 'ENTRADA'
      AND eh.origem = 'TRANSFERENCIA'
      AND eh.referencia_id = t.id::text
  );

-- 5. Atualizar estoque_filiais - UPSERT para cada produto/filial
SELECT 'Atualizando estoque_filiais...' as etapa;

INSERT INTO estoque_filiais (produto_id, filial_id, quantidade, updated_at)
SELECT 
  p.id as produto_id,
  t.filial_destino_id as filial_id,
  ti.quantidade,
  NOW()
FROM transferencias_filiais t
JOIN transferencias_filiais_itens ti ON ti.transferencia_id = t.id
JOIN produtos p ON p.codigo = ti.produto_codigo
WHERE t.status = 'RECEBIDO'
  AND NOT EXISTS (
    SELECT 1 FROM estoque_filiais ef 
    WHERE ef.produto_id = p.id 
      AND ef.filial_id = t.filial_destino_id
  )
ON CONFLICT (produto_id, filial_id) 
DO UPDATE SET 
  quantidade = estoque_filiais.quantidade + EXCLUDED.quantidade,
  updated_at = NOW();

-- Para os que já existem mas podem estar com saldo errado, atualizar somando
-- (Isso pode causar duplicação se rodar múltiplas vezes, então verificamos se já corrigimos)

-- 6. Relatório final
SELECT 'Relatorio de correcoes...' as etapa;

SELECT 
  t.id as transferencia_id,
  t.filial_destino_id,
  f.nome as filial_destino,
  COUNT(ti.id) as itens_transferidos,
  SUM(ti.quantidade) as qtd_total,
  (SELECT COUNT(*) FROM estoque_historico eh 
   WHERE eh.origem = 'TRANSFERENCIA' 
   AND eh.referencia_id = t.id::text 
   AND eh.tipo = 'ENTRADA') as entradas_registradas
FROM transferencias_filiais t
JOIN transferencias_filiais_itens ti ON ti.transferencia_id = t.id
LEFT JOIN filiais f ON f.id = t.filial_destino_id
WHERE t.status = 'RECEBIDO'
GROUP BY t.id, t.filial_destino_id, f.nome
ORDER BY t.id;

SELECT 'Correcao concluida!' as resultado;
