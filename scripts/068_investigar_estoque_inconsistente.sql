-- Script para investigar inconsistência de estoque do produto TRAVESSEIROS BOB SIMPLES (43474)

-- 1. Verificar o estoque atual na tabela estoque_filiais
SELECT 
  ef.id,
  ef.filial_id,
  f.codigo as filial_codigo,
  f.nome as filial_nome,
  ef.quantidade,
  ef.updated_at,
  p.codigo as produto_codigo,
  p.descricao as produto_descricao
FROM estoque_filiais ef
JOIN produtos p ON ef.produto_id = p.id
JOIN filiais f ON ef.filial_id = f.id
WHERE p.codigo = '43474';

-- 2. Verificar o histórico de movimentações deste produto
SELECT 
  eh.id,
  eh.created_at,
  eh.tipo,
  eh.quantidade,
  eh.saldo_anterior,
  eh.saldo_atual,
  eh.origem_tipo,
  f.codigo as filial_codigo,
  f.nome as filial_nome
FROM estoque_historico eh
JOIN produtos p ON eh.produto_id = p.id
JOIN filiais f ON eh.filial_id = f.id
WHERE p.codigo = '43474'
ORDER BY eh.created_at DESC
LIMIT 50;

-- 3. Calcular o saldo correto baseado no histórico
SELECT 
  f.codigo as filial_codigo,
  f.nome as filial_nome,
  SUM(CASE WHEN eh.tipo = 'ENTRADA' THEN eh.quantidade ELSE 0 END) as total_entradas,
  SUM(CASE WHEN eh.tipo = 'SAIDA' THEN eh.quantidade ELSE 0 END) as total_saidas,
  SUM(CASE WHEN eh.tipo = 'ENTRADA' THEN eh.quantidade ELSE -eh.quantidade END) as saldo_calculado
FROM estoque_historico eh
JOIN produtos p ON eh.produto_id = p.id
JOIN filiais f ON eh.filial_id = f.id
WHERE p.codigo = '43474'
GROUP BY f.id, f.codigo, f.nome;

-- 4. Verificar se há registros duplicados ou com valores errados
SELECT 
  eh.id,
  eh.created_at,
  eh.tipo,
  eh.quantidade,
  eh.origem_tipo,
  eh.origem_id
FROM estoque_historico eh
JOIN produtos p ON eh.produto_id = p.id
WHERE p.codigo = '43474'
  AND eh.quantidade > 100
ORDER BY eh.created_at DESC;
