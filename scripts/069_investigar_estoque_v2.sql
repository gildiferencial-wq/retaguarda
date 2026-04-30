-- Script para investigar inconsistência de estoque
-- Produto: TRAVESSEIROS BOB SIMPLES (código 43474)

-- 1. Encontrar o produto pelo código
SELECT 'PRODUTO ENCONTRADO:' as info;
SELECT id, codigo, descricao, estoque_atual, preco_venda, preco_custo
FROM produtos
WHERE codigo = '43474';

-- 2. Verificar estoque na tabela estoque_filiais
SELECT 'ESTOQUE POR FILIAL:' as info;
SELECT 
  ef.id,
  ef.filial_id,
  f.codigo as filial_codigo,
  f.nome as filial_nome,
  ef.quantidade,
  ef.custo_medio,
  ef.data_ultima_entrada,
  ef.data_ultima_saida
FROM estoque_filiais ef
JOIN filiais f ON f.id = ef.filial_id
JOIN produtos p ON p.id = ef.produto_id
WHERE p.codigo = '43474';

-- 3. Verificar histórico de movimentações
SELECT 'HISTORICO DE MOVIMENTACOES:' as info;
SELECT 
  eh.created_at,
  eh.tipo,
  eh.quantidade,
  eh.saldo_anterior,
  eh.saldo_posterior,
  eh.origem,
  eh.numero_documento,
  eh.observacao
FROM estoque_historico eh
JOIN produtos p ON p.id = eh.produto_id
WHERE p.codigo = '43474'
ORDER BY eh.created_at DESC
LIMIT 30;

-- 4. Calcular saldo correto baseado no histórico
SELECT 'CALCULO DO SALDO CORRETO:' as info;
SELECT 
  f.codigo as filial_codigo,
  f.nome as filial_nome,
  SUM(CASE WHEN eh.tipo = 'ENTRADA' THEN eh.quantidade ELSE 0 END) as total_entradas,
  SUM(CASE WHEN eh.tipo = 'SAIDA' THEN eh.quantidade ELSE 0 END) as total_saidas,
  SUM(CASE WHEN eh.tipo = 'ENTRADA' THEN eh.quantidade ELSE -eh.quantidade END) as saldo_calculado
FROM estoque_historico eh
JOIN produtos p ON p.id = eh.produto_id
JOIN filiais f ON f.id = eh.filial_id
WHERE p.codigo = '43474'
GROUP BY f.id, f.codigo, f.nome;

-- 5. Verificar se existem registros duplicados ou com valores absurdos
SELECT 'MOVIMENTACOES COM VALORES ALTOS (>100):' as info;
SELECT 
  eh.created_at,
  eh.tipo,
  eh.quantidade,
  eh.saldo_anterior,
  eh.saldo_posterior,
  eh.origem,
  eh.observacao
FROM estoque_historico eh
JOIN produtos p ON p.id = eh.produto_id
WHERE p.codigo = '43474'
  AND eh.quantidade > 100
ORDER BY eh.created_at DESC;
