-- Script para corrigir a transferência #26 que não teve entradas registradas
-- Data: 24/03/2026

-- Primeiro, buscar os dados da transferência e seus itens
DO $$
DECLARE
    v_transf RECORD;
    v_item RECORD;
    v_produto RECORD;
    v_estoque_atual NUMERIC;
    v_novo_estoque NUMERIC;
BEGIN
    -- Buscar a transferência 26
    SELECT 
        t.id,
        t.empresa_id,
        t.filial_origem_id,
        t.filial_destino_id,
        t.numero_requisicao,
        t.data_recebimento
    INTO v_transf
    FROM transferencias_filiais t
    WHERE t.id = 26;
    
    IF v_transf IS NULL THEN
        RAISE NOTICE 'Transferência 26 não encontrada';
        RETURN;
    END IF;
    
    RAISE NOTICE 'Processando transferência #% - Destino filial: %', v_transf.numero_requisicao, v_transf.filial_destino_id;
    
    -- Processar cada item da transferência
    FOR v_item IN 
        SELECT 
            ti.produto_id,
            ti.produto_codigo,
            ti.produto_descricao,
            ti.quantidade,
            ti.preco_custo,
            ti.valor_total
        FROM transferencias_filiais_itens ti
        WHERE ti.transferencia_id = 26
    LOOP
        -- Verificar se já existe movimento de entrada para este item
        IF NOT EXISTS (
            SELECT 1 FROM estoque_historico eh
            WHERE eh.produto_id = v_item.produto_id
            AND eh.filial_id = v_transf.filial_destino_id
            AND eh.tipo = 'ENTRADA'
            AND eh.observacao LIKE '%Transferência #26%'
        ) THEN
            -- Buscar estoque atual na filial destino
            SELECT COALESCE(ef.quantidade, 0) INTO v_estoque_atual
            FROM estoque_filiais ef
            WHERE ef.produto_id = v_item.produto_id
            AND ef.filial_id = v_transf.filial_destino_id;
            
            IF v_estoque_atual IS NULL THEN
                v_estoque_atual := 0;
            END IF;
            
            v_novo_estoque := v_estoque_atual + v_item.quantidade;
            
            -- Inserir movimento de ENTRADA no histórico
            INSERT INTO estoque_historico (
                empresa_id,
                filial_id,
                produto_id,
                tipo,
                quantidade,
                estoque_anterior,
                estoque_atual,
                custo_unitario,
                custo_total,
                observacao,
                created_at
            ) VALUES (
                v_transf.empresa_id,
                v_transf.filial_destino_id,
                v_item.produto_id,
                'ENTRADA',
                v_item.quantidade,
                v_estoque_atual,
                v_novo_estoque,
                v_item.preco_custo,
                v_item.valor_total,
                'Transferência #26 - Entrada de mercadoria (correção)',
                v_transf.data_recebimento
            );
            
            -- Atualizar ou inserir estoque na filial destino
            INSERT INTO estoque_filiais (
                empresa_id,
                filial_id,
                produto_id,
                quantidade,
                custo_medio,
                updated_at
            ) VALUES (
                v_transf.empresa_id,
                v_transf.filial_destino_id,
                v_item.produto_id,
                v_item.quantidade,
                v_item.preco_custo,
                NOW()
            )
            ON CONFLICT (filial_id, produto_id) 
            DO UPDATE SET 
                quantidade = estoque_filiais.quantidade + EXCLUDED.quantidade,
                updated_at = NOW();
            
            RAISE NOTICE 'Produto % - Entrada de % unidades registrada', v_item.produto_codigo, v_item.quantidade;
        ELSE
            RAISE NOTICE 'Produto % - Já possui entrada registrada, pulando...', v_item.produto_codigo;
        END IF;
    END LOOP;
    
    RAISE NOTICE 'Correção da transferência #26 concluída!';
END $$;

-- Verificar resultado
SELECT 
    'Movimentos de ENTRADA criados' as verificacao,
    COUNT(*) as total
FROM estoque_historico
WHERE observacao LIKE '%Transferência #26%'
AND tipo = 'ENTRADA';
