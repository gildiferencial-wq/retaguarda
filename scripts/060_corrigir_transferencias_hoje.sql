-- Script para corrigir transferências de hoje que não tiveram as entradas de estoque registradas
-- Este script identifica transferências com status RECEBIDO sem movimentação de entrada no estoque_historico
-- e cria as entradas faltantes

-- 1. Identificar transferências de hoje com status RECEBIDO que não têm entrada no estoque
DO $$
DECLARE
    transf RECORD;
    item RECORD;
    saldo_atual_produto NUMERIC;
    novo_saldo NUMERIC;
BEGIN
    RAISE NOTICE 'Iniciando correção de transferências de hoje...';
    
    -- Loop pelas transferências RECEBIDO de hoje
    FOR transf IN 
        SELECT t.id, t.filial_destino_id, t.data_recebimento, t.numero_requisicao
        FROM transferencias_filiais t
        WHERE t.status = 'RECEBIDO'
        AND DATE(t.data_recebimento) = CURRENT_DATE
        AND NOT EXISTS (
            -- Verificar se já existe movimento de entrada para esta transferência
            SELECT 1 FROM estoque_historico eh
            WHERE eh.origem = 'TRANSFERENCIA'
            AND eh.tipo = 'ENTRADA'
            AND eh.numero_documento = CONCAT('TRANSF-', t.id)
            AND eh.filial_id = t.filial_destino_id
        )
    LOOP
        RAISE NOTICE 'Processando transferência ID: %, Requisição: %', transf.id, transf.numero_requisicao;
        
        -- Loop pelos itens da transferência
        FOR item IN
            SELECT 
                ti.produto_id,
                ti.produto_codigo,
                ti.produto_descricao,
                ti.quantidade,
                ti.preco_custo,
                p.id as produto_uuid,
                p.empresa_id
            FROM transferencias_filiais_itens ti
            LEFT JOIN produtos p ON p.codigo = ti.produto_codigo
            WHERE ti.transferencia_id = transf.id
            AND ti.produto_id IS NOT NULL
        LOOP
            -- Buscar produto UUID pelo codigo se não tiver
            IF item.produto_uuid IS NULL THEN
                CONTINUE;
            END IF;
            
            -- Buscar saldo atual do produto na filial destino
            SELECT COALESCE(ef.quantidade, 0) INTO saldo_atual_produto
            FROM estoque_filiais ef
            WHERE ef.produto_id = item.produto_uuid
            AND ef.filial_id = transf.filial_destino_id
            LIMIT 1;
            
            IF saldo_atual_produto IS NULL THEN
                saldo_atual_produto := 0;
            END IF;
            
            novo_saldo := saldo_atual_produto + item.quantidade;
            
            -- Criar movimento de entrada no estoque_historico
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
            ) VALUES (
                gen_random_uuid(),
                item.empresa_id,
                transf.filial_destino_id,
                item.produto_uuid,
                'ENTRADA',
                'TRANSFERENCIA',
                CONCAT('TRANSF-', transf.id),
                item.quantidade,
                saldo_atual_produto,
                novo_saldo,
                CONCAT('Entrada por transferência #', transf.numero_requisicao, ' - Correção automática'),
                transf.data_recebimento
            );
            
            -- Atualizar estoque_filiais (adicionar quantidade)
            INSERT INTO estoque_filiais (
                id,
                empresa_id,
                filial_id,
                produto_id,
                quantidade,
                data_ultima_entrada,
                created_at,
                updated_at
            ) VALUES (
                gen_random_uuid(),
                item.empresa_id,
                transf.filial_destino_id,
                item.produto_uuid,
                item.quantidade,
                CURRENT_DATE,
                NOW(),
                NOW()
            )
            ON CONFLICT (produto_id, filial_id) 
            DO UPDATE SET 
                quantidade = estoque_filiais.quantidade + item.quantidade,
                data_ultima_entrada = CURRENT_DATE,
                updated_at = NOW();
            
            RAISE NOTICE '  - Produto %: +% unidades (saldo: % -> %)', 
                item.produto_codigo, item.quantidade, saldo_atual_produto, novo_saldo;
        END LOOP;
        
        RAISE NOTICE 'Transferência % corrigida com sucesso!', transf.id;
    END LOOP;
    
    RAISE NOTICE 'Correção concluída!';
END $$;

-- 2. Mostrar resumo das transferências de hoje
SELECT 
    t.id,
    t.numero_requisicao,
    t.status,
    fo.nome as filial_origem,
    fd.nome as filial_destino,
    t.total_itens,
    t.custo_total_produtos,
    t.data_baixa_estoque,
    t.data_recebimento,
    (SELECT COUNT(*) FROM estoque_historico eh 
     WHERE eh.numero_documento = CONCAT('TRANSF-', t.id) 
     AND eh.tipo = 'ENTRADA') as movimentos_entrada
FROM transferencias_filiais t
LEFT JOIN filiais fo ON fo.id = t.filial_origem_id
LEFT JOIN filiais fd ON fd.id = t.filial_destino_id
WHERE DATE(t.created_at) = CURRENT_DATE
   OR DATE(t.data_recebimento) = CURRENT_DATE
ORDER BY t.id;
