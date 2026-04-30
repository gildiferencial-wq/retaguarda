-- Script para corrigir TODAS as transferencias RECEBIDAS que nao tiveram entradas registradas
-- Versao 4: Corrigido para usar UUID do produto (join com tabela produtos)

-- =====================================================
-- PASSO 1: Verificar transferencias com problemas
-- =====================================================
SELECT 
    'DIAGNOSTICO - Transferencias RECEBIDAS' as info;

SELECT 
    t.id as transferencia_id,
    t.numero_requisicao,
    t.filial_destino_id,
    t.status,
    t.data_recebimento,
    (SELECT COUNT(*) FROM transferencias_filiais_itens WHERE transferencia_id = t.id) as total_itens,
    (SELECT COUNT(*) FROM estoque_historico eh 
     JOIN transferencias_filiais_itens ti ON ti.transferencia_id = t.id
     JOIN produtos p ON p.id = ti.produto_id
     WHERE eh.filial_id = t.filial_destino_id 
     AND eh.produto_id = p.uuid
     AND eh.tipo = 'ENTRADA'
     AND eh.referencia_tipo = 'TRANSFERENCIA'
     AND eh.referencia_id = t.id::text) as entradas_registradas
FROM transferencias_filiais t
WHERE t.status = 'RECEBIDO'
ORDER BY t.id;

-- =====================================================
-- PASSO 2: Inserir movimentos de ENTRADA faltantes
-- =====================================================
SELECT 'INSERINDO MOVIMENTOS DE ENTRADA...' as info;

INSERT INTO estoque_historico (
    empresa_id,
    filial_id,
    produto_id,
    tipo,
    quantidade,
    quantidade_anterior,
    quantidade_nova,
    preco_custo,
    referencia_tipo,
    referencia_id,
    observacao,
    created_at
)
SELECT 
    f.empresa_id,
    t.filial_destino_id,
    p.uuid as produto_id,
    'ENTRADA',
    ti.quantidade,
    COALESCE(ef.quantidade, 0),
    COALESCE(ef.quantidade, 0) + ti.quantidade,
    COALESCE(ti.preco_custo, p.preco_custo, 0),
    'TRANSFERENCIA',
    t.id::text,
    'Entrada por transferencia #' || t.numero_requisicao || ' (correcao)',
    COALESCE(t.data_recebimento, NOW())
FROM transferencias_filiais t
JOIN transferencias_filiais_itens ti ON ti.transferencia_id = t.id
JOIN produtos p ON p.id = ti.produto_id
JOIN filiais f ON f.id = t.filial_destino_id
LEFT JOIN estoque_filiais ef ON ef.filial_id = t.filial_destino_id AND ef.produto_id = p.uuid
WHERE t.status = 'RECEBIDO'
AND NOT EXISTS (
    SELECT 1 FROM estoque_historico eh
    WHERE eh.filial_id = t.filial_destino_id
    AND eh.produto_id = p.uuid
    AND eh.tipo = 'ENTRADA'
    AND eh.referencia_tipo = 'TRANSFERENCIA'
    AND eh.referencia_id = t.id::text
);

-- =====================================================
-- PASSO 3: Atualizar estoque_filiais (INSERT ou UPDATE)
-- =====================================================
SELECT 'ATUALIZANDO ESTOQUES...' as info;

-- Primeiro, inserir registros que nao existem
INSERT INTO estoque_filiais (empresa_id, filial_id, produto_id, quantidade, preco_custo, updated_at)
SELECT DISTINCT
    f.empresa_id,
    t.filial_destino_id,
    p.uuid,
    0,
    COALESCE(ti.preco_custo, p.preco_custo, 0),
    NOW()
FROM transferencias_filiais t
JOIN transferencias_filiais_itens ti ON ti.transferencia_id = t.id
JOIN produtos p ON p.id = ti.produto_id
JOIN filiais f ON f.id = t.filial_destino_id
WHERE t.status = 'RECEBIDO'
AND NOT EXISTS (
    SELECT 1 FROM estoque_filiais ef
    WHERE ef.filial_id = t.filial_destino_id
    AND ef.produto_id = p.uuid
)
ON CONFLICT (filial_id, produto_id) DO NOTHING;

-- Agora atualizar as quantidades somando as entradas das transferencias
UPDATE estoque_filiais ef
SET 
    quantidade = ef.quantidade + subq.qtd_entrada,
    updated_at = NOW()
FROM (
    SELECT 
        t.filial_destino_id,
        p.uuid as produto_uuid,
        SUM(ti.quantidade) as qtd_entrada
    FROM transferencias_filiais t
    JOIN transferencias_filiais_itens ti ON ti.transferencia_id = t.id
    JOIN produtos p ON p.id = ti.produto_id
    WHERE t.status = 'RECEBIDO'
    AND EXISTS (
        -- Apenas atualizar se o movimento de entrada foi criado agora (com observacao de correcao)
        SELECT 1 FROM estoque_historico eh
        WHERE eh.filial_id = t.filial_destino_id
        AND eh.produto_id = p.uuid
        AND eh.tipo = 'ENTRADA'
        AND eh.referencia_tipo = 'TRANSFERENCIA'
        AND eh.referencia_id = t.id::text
        AND eh.observacao LIKE '%correcao%'
    )
    GROUP BY t.filial_destino_id, p.uuid
) subq
WHERE ef.filial_id = subq.filial_destino_id
AND ef.produto_id = subq.produto_uuid;

-- =====================================================
-- PASSO 4: Verificar resultado final
-- =====================================================
SELECT 'RESULTADO FINAL:' as info;

SELECT 
    t.id as transferencia_id,
    t.numero_requisicao,
    fd.nome as filial_destino,
    (SELECT COUNT(*) FROM transferencias_filiais_itens WHERE transferencia_id = t.id) as total_itens,
    (SELECT COUNT(*) FROM estoque_historico eh 
     JOIN transferencias_filiais_itens ti ON ti.transferencia_id = t.id
     JOIN produtos p ON p.id = ti.produto_id
     WHERE eh.filial_id = t.filial_destino_id 
     AND eh.produto_id = p.uuid
     AND eh.tipo = 'ENTRADA'
     AND eh.referencia_tipo = 'TRANSFERENCIA'
     AND eh.referencia_id = t.id::text) as entradas_registradas
FROM transferencias_filiais t
JOIN filiais fd ON fd.id = t.filial_destino_id
WHERE t.status = 'RECEBIDO'
ORDER BY t.id;

SELECT 'CORRECAO CONCLUIDA!' as info;
