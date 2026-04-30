-- =====================================================
-- SCRIPT DE CORRECAO: TODAS TRANSFERENCIAS RECEBIDAS
-- Este script corrige TODAS as transferencias com status
-- RECEBIDO que nao tiveram as entradas registradas
-- =====================================================

-- 1. Primeiro, vamos identificar todas as transferencias RECEBIDAS
-- que nao tem movimentos de ENTRADA no estoque_historico

DO $$
DECLARE
    v_transf RECORD;
    v_item RECORD;
    v_filial_destino RECORD;
    v_empresa_id UUID;
    v_contador_transf INTEGER := 0;
    v_contador_itens INTEGER := 0;
    v_total_transf INTEGER := 0;
BEGIN
    RAISE NOTICE '=== INICIANDO CORRECAO DE TRANSFERENCIAS ===';
    RAISE NOTICE 'Data/Hora: %', NOW();
    
    -- Contar total de transferencias RECEBIDAS
    SELECT COUNT(*) INTO v_total_transf
    FROM transferencias_filiais
    WHERE status = 'RECEBIDO';
    
    RAISE NOTICE 'Total de transferencias com status RECEBIDO: %', v_total_transf;
    
    -- Loop em todas as transferencias RECEBIDAS
    FOR v_transf IN 
        SELECT 
            t.id,
            t.filial_origem_id,
            t.filial_destino_id,
            t.data_recebimento,
            fo.codigo AS origem_codigo,
            fo.nome AS origem_nome,
            fd.codigo AS destino_codigo,
            fd.nome AS destino_nome
        FROM transferencias_filiais t
        JOIN filiais fo ON fo.id = t.filial_origem_id
        JOIN filiais fd ON fd.id = t.filial_destino_id
        WHERE t.status = 'RECEBIDO'
        ORDER BY t.id
    LOOP
        -- Buscar empresa_id da filial destino
        SELECT empresa_id INTO v_empresa_id FROM filiais WHERE id = v_transf.filial_destino_id;
        
        RAISE NOTICE '';
        RAISE NOTICE '--- Transferencia #% ---', v_transf.id;
        RAISE NOTICE 'Origem: % - %', v_transf.origem_codigo, v_transf.origem_nome;
        RAISE NOTICE 'Destino: % - %', v_transf.destino_codigo, v_transf.destino_nome;
        
        -- Loop nos itens da transferencia
        FOR v_item IN 
            SELECT 
                ti.id AS item_id,
                ti.produto_id,
                ti.produto_codigo,
                ti.produto_descricao,
                ti.quantidade,
                ti.preco_custo,
                ti.valor_total
            FROM transferencias_filiais_itens ti
            WHERE ti.transferencia_id = v_transf.id
        LOOP
            -- Verificar se ja existe movimento de ENTRADA para este item
            IF NOT EXISTS (
                SELECT 1 FROM estoque_historico
                WHERE produto_id = v_item.produto_id
                  AND filial_id = v_transf.filial_destino_id
                  AND tipo = 'ENTRADA'
                  AND origem = 'TRANSFERENCIA'
                  AND referencia_id = v_transf.id::text
            ) THEN
                -- Criar movimento de ENTRADA no estoque_historico
                INSERT INTO estoque_historico (
                    empresa_id,
                    filial_id,
                    produto_id,
                    tipo,
                    quantidade,
                    quantidade_anterior,
                    quantidade_nova,
                    custo_unitario,
                    custo_total,
                    origem,
                    referencia_id,
                    observacao,
                    created_at
                )
                SELECT 
                    v_empresa_id,
                    v_transf.filial_destino_id,
                    v_item.produto_id,
                    'ENTRADA',
                    v_item.quantidade,
                    COALESCE(ef.quantidade, 0),
                    COALESCE(ef.quantidade, 0) + v_item.quantidade,
                    v_item.preco_custo,
                    v_item.valor_total,
                    'TRANSFERENCIA',
                    v_transf.id::text,
                    'Entrada por transferencia #' || v_transf.id || ' - Correcao automatica',
                    COALESCE(v_transf.data_recebimento, NOW())
                FROM (SELECT 1) AS dummy
                LEFT JOIN estoque_filiais ef ON ef.produto_id = v_item.produto_id 
                    AND ef.filial_id = v_transf.filial_destino_id;
                
                -- Atualizar ou inserir estoque_filiais
                INSERT INTO estoque_filiais (
                    empresa_id,
                    filial_id,
                    produto_id,
                    quantidade,
                    custo_medio,
                    updated_at
                )
                VALUES (
                    v_empresa_id,
                    v_transf.filial_destino_id,
                    v_item.produto_id,
                    v_item.quantidade,
                    v_item.preco_custo,
                    NOW()
                )
                ON CONFLICT (filial_id, produto_id) DO UPDATE SET
                    quantidade = estoque_filiais.quantidade + EXCLUDED.quantidade,
                    updated_at = NOW();
                
                v_contador_itens := v_contador_itens + 1;
                RAISE NOTICE '  [+] Produto %: % - Qtd: %', v_item.produto_codigo, v_item.produto_descricao, v_item.quantidade;
            ELSE
                RAISE NOTICE '  [=] Produto %: % - Ja tinha entrada', v_item.produto_codigo, v_item.produto_descricao;
            END IF;
        END LOOP;
        
        v_contador_transf := v_contador_transf + 1;
    END LOOP;
    
    RAISE NOTICE '';
    RAISE NOTICE '=== RESUMO DA CORRECAO ===';
    RAISE NOTICE 'Transferencias processadas: %', v_contador_transf;
    RAISE NOTICE 'Itens corrigidos (entradas criadas): %', v_contador_itens;
    RAISE NOTICE '=========================';
END $$;

-- 2. Verificar resultado - Movimentos de entrada por transferencia
SELECT 
    'VERIFICACAO' AS tipo,
    eh.referencia_id AS transf_id,
    COUNT(*) AS qtd_movimentos,
    SUM(eh.quantidade) AS total_quantidade
FROM estoque_historico eh
WHERE eh.origem = 'TRANSFERENCIA'
  AND eh.tipo = 'ENTRADA'
GROUP BY eh.referencia_id
ORDER BY eh.referencia_id::integer;
