-- =====================================================
-- FUNCTIONS E TRIGGERS
-- Automações e lógica de negócio
-- =====================================================

-- Atualizar campo updated_at automaticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_empresas_updated_at BEFORE UPDATE ON empresas
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_operadores_updated_at BEFORE UPDATE ON operadores
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_produtos_updated_at BEFORE UPDATE ON produtos
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_vendas_updated_at BEFORE UPDATE ON vendas
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_formas_pagamento_updated_at BEFORE UPDATE ON formas_pagamento
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_despesas_updated_at BEFORE UPDATE ON despesas
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- Atualizar estoque ao finalizar venda
-- =====================================================
CREATE OR REPLACE FUNCTION atualizar_estoque_venda()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'FINALIZADO' AND OLD.status != 'FINALIZADO' THEN
        UPDATE produtos p
        SET estoque_atual = estoque_atual - vi.quantidade
        FROM vendas_itens vi
        WHERE vi.venda_id = NEW.id
          AND vi.produto_id = p.id
          AND vi.cancelado = false;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_atualizar_estoque
    AFTER UPDATE ON vendas
    FOR EACH ROW
    EXECUTE FUNCTION atualizar_estoque_venda();

-- =====================================================
-- Registrar ocorrência ao cancelar cupom
-- =====================================================
CREATE OR REPLACE FUNCTION registrar_ocorrencia_cancelamento()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'CANCELADO' AND OLD.status != 'CANCELADO' THEN
        INSERT INTO ocorrencias (
            empresa_id,
            caixa_id,
            operador_id,
            venda_id,
            tipo,
            descricao,
            valor_envolvido
        ) VALUES (
            NEW.empresa_id,
            NEW.caixa_id,
            NEW.operador_id,
            NEW.id,
            'CANCELAMENTO_CUPOM',
            'Cupom ' || NEW.numero_cupom || ' cancelado. Motivo: ' || COALESCE(NEW.motivo_cancelamento, 'Não informado'),
            NEW.valor_total
        );
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_ocorrencia_cancelamento
    AFTER UPDATE ON vendas
    FOR EACH ROW
    EXECUTE FUNCTION registrar_ocorrencia_cancelamento();

-- =====================================================
-- Atualizar saldo de diferenças do operador
-- =====================================================
CREATE OR REPLACE FUNCTION atualizar_saldo_operador()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE operadores
    SET saldo_diferencas = saldo_diferencas + NEW.valor
    WHERE id = NEW.operador_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_saldo_operador
    AFTER INSERT ON operadores_diferencas
    FOR EACH ROW
    EXECUTE FUNCTION atualizar_saldo_operador();

-- =====================================================
-- Registrar movimento na tesouraria ao fazer sangria
-- =====================================================
CREATE OR REPLACE FUNCTION registrar_sangria_tesouraria()
RETURNS TRIGGER AS $$
DECLARE
    v_empresa_id UUID;
BEGIN
    SELECT empresa_id INTO v_empresa_id
    FROM caixas
    WHERE id = NEW.caixa_id;
    
    INSERT INTO tesouraria (
        empresa_id,
        tipo,
        origem,
        descricao,
        valor,
        sangria_id
    ) VALUES (
        v_empresa_id,
        'ENTRADA',
        'SANGRIA',
        'Sangria do caixa - ' || COALESCE(NEW.motivo, 'Sem motivo'),
        NEW.valor,
        NEW.id
    );
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_sangria_tesouraria
    AFTER INSERT ON sangrias
    FOR EACH ROW
    EXECUTE FUNCTION registrar_sangria_tesouraria();

-- =====================================================
-- Calcular totais da venda ao inserir/atualizar itens
-- =====================================================
CREATE OR REPLACE FUNCTION calcular_totais_venda()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE vendas
    SET 
        valor_subtotal = (
            SELECT COALESCE(SUM(preco_final), 0)
            FROM vendas_itens
            WHERE venda_id = COALESCE(NEW.venda_id, OLD.venda_id)
              AND cancelado = false
        ),
        valor_total = (
            SELECT COALESCE(SUM(preco_final), 0)
            FROM vendas_itens
            WHERE venda_id = COALESCE(NEW.venda_id, OLD.venda_id)
              AND cancelado = false
        )
    WHERE id = COALESCE(NEW.venda_id, OLD.venda_id);
    
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_calcular_totais_insert
    AFTER INSERT ON vendas_itens
    FOR EACH ROW
    EXECUTE FUNCTION calcular_totais_venda();

CREATE TRIGGER trigger_calcular_totais_update
    AFTER UPDATE ON vendas_itens
    FOR EACH ROW
    EXECUTE FUNCTION calcular_totais_venda();

CREATE TRIGGER trigger_calcular_totais_delete
    AFTER DELETE ON vendas_itens
    FOR EACH ROW
    EXECUTE FUNCTION calcular_totais_venda();
