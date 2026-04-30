-- Inserir regras fiscais para SIMPLES NACIONAL
-- CSOSN 102 - Tributada sem permissão de crédito (mais comum no Simples Nacional)

-- Alimentos básicos
INSERT INTO regras_fiscais (regime_tributario, ncm_codigo, cfop_saida, cst_icms, cst_pis, cst_cofins, aliquota_icms, aliquota_pis, aliquota_cofins, origem_mercadoria, observacao)
VALUES 
  ('SIMPLES_NACIONAL', '19012000', '5102', '102', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - CSOSN 102'),
  ('SIMPLES_NACIONAL', '19019000', '5102', '102', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - CSOSN 102'),
  ('SIMPLES_NACIONAL', '11010000', '5102', '102', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - CSOSN 102'),
  ('SIMPLES_NACIONAL', '10063000', '5102', '102', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - CSOSN 102'),
  ('SIMPLES_NACIONAL', '04070019', '5102', '102', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - CSOSN 102')
ON CONFLICT (regime_tributario, ncm_codigo) DO NOTHING;

-- Carnes e peixes
INSERT INTO regras_fiscais (regime_tributario, ncm_codigo, cfop_saida, cst_icms, cst_pis, cst_cofins, aliquota_icms, aliquota_pis, aliquota_cofins, origem_mercadoria, observacao)
VALUES 
  ('SIMPLES_NACIONAL', '02013000', '5102', '102', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - Carne bovina'),
  ('SIMPLES_NACIONAL', '02071200', '5102', '102', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - Frango'),
  ('SIMPLES_NACIONAL', '03023200', '5102', '102', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - Peixes'),
  ('SIMPLES_NACIONAL', '02032900', '5102', '102', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - Carne suína')
ON CONFLICT (regime_tributario, ncm_codigo) DO NOTHING;

-- Bebidas
INSERT INTO regras_fiscais (regime_tributario, ncm_codigo, cfop_saida, cst_icms, cst_pis, cst_cofins, aliquota_icms, aliquota_pis, aliquota_cofins, origem_mercadoria, observacao)
VALUES 
  ('SIMPLES_NACIONAL', '22021000', '5102', '102', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - Refrigerantes'),
  ('SIMPLES_NACIONAL', '22029000', '5102', '102', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - Outras bebidas'),
  ('SIMPLES_NACIONAL', '22030000', '5405', '60', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - Cerveja (ST)'),
  ('SIMPLES_NACIONAL', '09012100', '5102', '102', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - Café')
ON CONFLICT (regime_tributario, ncm_codigo) DO NOTHING;

-- Produtos de limpeza e higiene
INSERT INTO regras_fiscais (regime_tributario, ncm_codigo, cfop_saida, cst_icms, cst_pis, cst_cofins, aliquota_icms, aliquota_pis, aliquota_cofins, origem_mercadoria, observacao)
VALUES 
  ('SIMPLES_NACIONAL', '34011190', '5102', '102', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - Sabonetes'),
  ('SIMPLES_NACIONAL', '34022000', '5102', '102', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - Detergentes'),
  ('SIMPLES_NACIONAL', '33061000', '5102', '102', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - Creme dental'),
  ('SIMPLES_NACIONAL', '96032100', '5102', '102', '49', '49', 0.00, 0.00, 0.00, '0', 'Simples Nacional - Escovas de dente')
ON CONFLICT (regime_tributario, ncm_codigo) DO NOTHING;

-- ========================================
-- LUCRO PRESUMIDO
-- ========================================

-- Alimentos básicos - Lucro Presumido (ICMS 18%, PIS 0,65%, COFINS 3%)
INSERT INTO regras_fiscais (regime_tributario, ncm_codigo, cfop_saida, cst_icms, cst_pis, cst_cofins, aliquota_icms, aliquota_pis, aliquota_cofins, origem_mercadoria, observacao)
VALUES 
  ('LUCRO_PRESUMIDO', '19012000', '5102', '00', '01', '01', 18.00, 0.65, 3.00, '0', 'Lucro Presumido - Tributação normal'),
  ('LUCRO_PRESUMIDO', '19019000', '5102', '00', '01', '01', 18.00, 0.65, 3.00, '0', 'Lucro Presumido - Tributação normal'),
  ('LUCRO_PRESUMIDO', '11010000', '5102', '00', '01', '01', 18.00, 0.65, 3.00, '0', 'Lucro Presumido - Tributação normal'),
  ('LUCRO_PRESUMIDO', '10063000', '5102', '00', '01', '01', 18.00, 0.65, 3.00, '0', 'Lucro Presumido - Tributação normal'),
  ('LUCRO_PRESUMIDO', '04070019', '5102', '00', '01', '01', 12.00, 0.65, 3.00, '0', 'Lucro Presumido - Ovos com ICMS reduzido')
ON CONFLICT (regime_tributario, ncm_codigo) DO NOTHING;

-- Carnes - Lucro Presumido
INSERT INTO regras_fiscais (regime_tributario, ncm_codigo, cfop_saida, cst_icms, cst_pis, cst_cofins, aliquota_icms, aliquota_pis, aliquota_cofins, origem_mercadoria, observacao)
VALUES 
  ('LUCRO_PRESUMIDO', '02013000', '5102', '00', '01', '01', 12.00, 0.65, 3.00, '0', 'Lucro Presumido - Carne bovina'),
  ('LUCRO_PRESUMIDO', '02071200', '5102', '00', '01', '01', 12.00, 0.65, 3.00, '0', 'Lucro Presumido - Frango'),
  ('LUCRO_PRESUMIDO', '03023200', '5102', '00', '01', '01', 12.00, 0.65, 3.00, '0', 'Lucro Presumido - Peixes')
ON CONFLICT (regime_tributario, ncm_codigo) DO NOTHING;

-- Bebidas com ST - Lucro Presumido
INSERT INTO regras_fiscais (regime_tributario, ncm_codigo, cfop_saida, cst_icms, cst_pis, cst_cofins, aliquota_icms, aliquota_pis, aliquota_cofins, origem_mercadoria, observacao)
VALUES 
  ('LUCRO_PRESUMIDO', '22021000', '5405', '60', '01', '01', 0.00, 0.65, 3.00, '0', 'Lucro Presumido - Refrigerante com ST'),
  ('LUCRO_PRESUMIDO', '22030000', '5405', '60', '01', '01', 0.00, 0.65, 3.00, '0', 'Lucro Presumido - Cerveja com ST')
ON CONFLICT (regime_tributario, ncm_codigo) DO NOTHING;

-- ========================================
-- LUCRO REAL (PIS/COFINS não-cumulativo)
-- ========================================

INSERT INTO regras_fiscais (regime_tributario, ncm_codigo, cfop_saida, cst_icms, cst_pis, cst_cofins, aliquota_icms, aliquota_pis, aliquota_cofins, origem_mercadoria, observacao)
VALUES 
  ('LUCRO_REAL', '19012000', '5102', '00', '01', '01', 18.00, 1.65, 7.60, '0', 'Lucro Real - Regime não-cumulativo'),
  ('LUCRO_REAL', '19019000', '5102', '00', '01', '01', 18.00, 1.65, 7.60, '0', 'Lucro Real - Regime não-cumulativo'),
  ('LUCRO_REAL', '11010000', '5102', '00', '01', '01', 18.00, 1.65, 7.60, '0', 'Lucro Real - Regime não-cumulativo'),
  ('LUCRO_REAL', '10063000', '5102', '00', '01', '01', 18.00, 1.65, 7.60, '0', 'Lucro Real - Regime não-cumulativo'),
  ('LUCRO_REAL', '02013000', '5102', '00', '01', '01', 12.00, 1.65, 7.60, '0', 'Lucro Real - Carne bovina'),
  ('LUCRO_REAL', '02071200', '5102', '00', '01', '01', 12.00, 1.65, 7.60, '0', 'Lucro Real - Frango'),
  ('LUCRO_REAL', '22021000', '5405', '60', '01', '01', 0.00, 1.65, 7.60, '0', 'Lucro Real - Refrigerante com ST'),
  ('LUCRO_REAL', '34011190', '5102', '00', '01', '01', 18.00, 1.65, 7.60, '0', 'Lucro Real - Sabonetes'),
  ('LUCRO_REAL', '34022000', '5102', '00', '01', '01', 18.00, 1.65, 7.60, '0', 'Lucro Real - Detergentes')
ON CONFLICT (regime_tributario, ncm_codigo) DO NOTHING;

-- ========================================
-- MEI (Isento de ICMS e PIS/COFINS)
-- ========================================

INSERT INTO regras_fiscais (regime_tributario, ncm_codigo, cfop_saida, cst_icms, cst_pis, cst_cofins, aliquota_icms, aliquota_pis, aliquota_cofins, origem_mercadoria, observacao)
VALUES 
  ('MEI', '19012000', '5102', '103', '49', '49', 0.00, 0.00, 0.00, '0', 'MEI - Isento (CSOSN 103)'),
  ('MEI', '19019000', '5102', '103', '49', '49', 0.00, 0.00, 0.00, '0', 'MEI - Isento (CSOSN 103)'),
  ('MEI', '11010000', '5102', '103', '49', '49', 0.00, 0.00, 0.00, '0', 'MEI - Isento (CSOSN 103)'),
  ('MEI', '34011190', '5102', '103', '49', '49', 0.00, 0.00, 0.00, '0', 'MEI - Isento (CSOSN 103)')
ON CONFLICT (regime_tributario, ncm_codigo) DO NOTHING;
