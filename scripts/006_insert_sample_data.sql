-- =====================================================
-- DADOS DE EXEMPLO
-- Formas de pagamento padrão
-- =====================================================

-- Buscar ID da primeira empresa
DO $$
DECLARE
  v_empresa_id UUID;
BEGIN
  SELECT id INTO v_empresa_id FROM empresas LIMIT 1;
  
  IF v_empresa_id IS NOT NULL THEN
    -- Inserir formas de pagamento padrão
    INSERT INTO formas_pagamento (empresa_id, codigo, descricao, tipo, permite_troco, usa_tef, conta_contabil, ativo) VALUES
    (v_empresa_id, '01', 'Dinheiro', 'DINHEIRO', true, false, '1.01.01.001', true),
    (v_empresa_id, '02', 'Cartão de Crédito', 'CARTAO_CREDITO', false, true, '1.01.01.002', true),
    (v_empresa_id, '03', 'Cartão de Débito', 'CARTAO_DEBITO', false, true, '1.01.01.003', true),
    (v_empresa_id, '04', 'PIX', 'PIX', false, false, '1.01.01.004', true),
    (v_empresa_id, '05', 'Vale Alimentação', 'VALE', false, true, '1.01.01.005', true)
    ON CONFLICT DO NOTHING;
    
    -- Inserir alguns produtos de exemplo
    INSERT INTO produtos (
      empresa_id, codigo, codigo_barras, descricao, unidade, preco_venda, preco_custo,
      estoque_atual, estoque_minimo, origem_mercadoria, ativo
    ) VALUES
    (v_empresa_id, '001', '7891234567890', 'Arroz Branco 5kg', 'UN', 25.90, 18.50, 50, 10, '0', true),
    (v_empresa_id, '002', '7891234567891', 'Feijão Preto 1kg', 'UN', 8.90, 6.20, 80, 15, '0', true),
    (v_empresa_id, '003', '7891234567892', 'Óleo de Soja 900ml', 'UN', 7.50, 5.80, 120, 20, '0', true),
    (v_empresa_id, '004', '7891234567893', 'Açúcar Cristal 1kg', 'UN', 4.90, 3.50, 100, 20, '0', true),
    (v_empresa_id, '005', '7891234567894', 'Café Torrado 500g', 'UN', 12.90, 9.20, 60, 10, '0', true)
    ON CONFLICT DO NOTHING;
    
  END IF;
END $$;
