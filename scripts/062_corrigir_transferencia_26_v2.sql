-- Script para corrigir a transferência #26 que foi recebida mas não teve as entradas registradas
-- Data: 23/03/2026

-- Primeiro, vamos verificar os dados da transferência
SELECT 
  t.id,
  t.numero_requisicao,
  t.status,
  t.filial_origem_id,
  t.filial_destino_id,
  fo.codigo as origem_codigo,
  fo.nome as origem_nome,
  fd.codigo as destino_codigo,
  fd.nome as destino_nome,
  fd.empresa_id
FROM transferencias_filiais t
JOIN filiais fo ON fo.id = t.filial_origem_id
JOIN filiais fd ON fd.id = t.filial_destino_id
WHERE t.id = 26;

-- Buscar itens da transferência
SELECT 
  ti.id,
  ti.produto_id,
  ti.produto_codigo,
  ti.produto_descricao,
  ti.quantidade,
  ti.preco_custo
FROM transferencias_filiais_itens ti
WHERE ti.transferencia_id = 26;

-- Inserir movimentos de ENTRADA no estoque_historico para cada item
-- Usando a filial_destino_id e empresa_id da filial destino
INSERT INTO estoque_historico (
  id,
  empresa_id,
  filial_id,
  produto_id,
  tipo,
  quantidade,
  origem,
  numero_documento,
  observacao,
  created_at
)
SELECT 
  gen_random_uuid(),
  fd.empresa_id,
  t.filial_destino_id,
  p.id,
  'ENTRADA',
  ti.quantidade,
  'TRANSFERENCIA_ENTRADA',
  'TRANSF-' || t.numero_requisicao::text,
  'Correcao: Entrada por transferencia #' || t.numero_requisicao,
  NOW()
FROM transferencias_filiais_itens ti
JOIN transferencias_filiais t ON t.id = ti.transferencia_id
JOIN filiais fd ON fd.id = t.filial_destino_id
JOIN produtos p ON p.codigo = ti.produto_codigo AND p.empresa_id = fd.empresa_id
WHERE ti.transferencia_id = 26
  AND NOT EXISTS (
    SELECT 1 FROM estoque_historico eh
    WHERE eh.filial_id = t.filial_destino_id
      AND eh.produto_id = p.id
      AND eh.origem = 'TRANSFERENCIA_ENTRADA'
      AND eh.numero_documento = 'TRANSF-' || t.numero_requisicao::text
  );

-- Atualizar ou inserir no estoque_filiais para a filial destino
INSERT INTO estoque_filiais (
  id,
  empresa_id,
  filial_id,
  produto_id,
  quantidade,
  data_ultima_entrada,
  created_at,
  updated_at
)
SELECT 
  gen_random_uuid(),
  fd.empresa_id,
  t.filial_destino_id,
  p.id,
  ti.quantidade,
  CURRENT_DATE,
  NOW(),
  NOW()
FROM transferencias_filiais_itens ti
JOIN transferencias_filiais t ON t.id = ti.transferencia_id
JOIN filiais fd ON fd.id = t.filial_destino_id
JOIN produtos p ON p.codigo = ti.produto_codigo AND p.empresa_id = fd.empresa_id
WHERE ti.transferencia_id = 26
ON CONFLICT (filial_id, produto_id) 
DO UPDATE SET 
  quantidade = estoque_filiais.quantidade + EXCLUDED.quantidade,
  data_ultima_entrada = CURRENT_DATE,
  updated_at = NOW();

-- Verificar resultado
SELECT 'Movimentos de entrada criados:' as info;
SELECT COUNT(*) as total_entradas
FROM estoque_historico
WHERE origem = 'TRANSFERENCIA_ENTRADA'
  AND numero_documento = 'TRANSF-26';
