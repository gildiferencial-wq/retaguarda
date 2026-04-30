-- =====================================================
-- DADOS INICIAIS - CFOP
-- Principais códigos fiscais para varejo
-- =====================================================

INSERT INTO cfop (codigo, descricao, tipo, aplicacao) VALUES
('5102', 'Venda de mercadoria adquirida ou recebida de terceiros', 'SAIDA', 'Venda de produto para consumidor final no mesmo estado'),
('5405', 'Venda de mercadoria adquirida ou recebida de terceiros em operação com mercadoria sujeita ao regime de substituição tributária', 'SAIDA', 'Venda com ST no mesmo estado'),
('6102', 'Venda de mercadoria adquirida ou recebida de terceiros', 'SAIDA', 'Venda de produto para consumidor final em outro estado'),
('6404', 'Venda de mercadoria adquirida ou recebida de terceiros sujeita ao regime de substituição tributária', 'SAIDA', 'Venda com ST em outro estado'),
('5929', 'Lançamento efetuado em decorrência de emissão de documento fiscal relativo a operação ou prestação também registrada em equipamento Emissor de Cupom Fiscal - ECF', 'SAIDA', 'Emissão de NFC-e'),
('1102', 'Compra para comercialização', 'ENTRADA', 'Compra de mercadoria para revenda'),
('2102', 'Compra para comercialização', 'ENTRADA', 'Compra de mercadoria para revenda de outro estado')
ON CONFLICT (codigo) DO NOTHING;

-- =====================================================
-- DADOS INICIAIS - CST ICMS
-- =====================================================

INSERT INTO cst_icms (codigo, descricao) VALUES
('00', 'Tributada integralmente'),
('10', 'Tributada e com cobrança do ICMS por substituição tributária'),
('20', 'Com redução de base de cálculo'),
('30', 'Isenta ou não tributada e com cobrança do ICMS por substituição tributária'),
('40', 'Isenta'),
('41', 'Não tributada'),
('50', 'Suspensão'),
('51', 'Diferimento'),
('60', 'ICMS cobrado anteriormente por substituição tributária'),
('70', 'Com redução de base de cálculo e cobrança do ICMS por substituição tributária'),
('90', 'Outras')
ON CONFLICT (codigo) DO NOTHING;

-- =====================================================
-- DADOS INICIAIS - CST PIS/COFINS
-- =====================================================

INSERT INTO cst_pis_cofins (codigo, descricao, tipo) VALUES
-- PIS
('01', 'Operação Tributável com Alíquota Básica', 'PIS'),
('02', 'Operação Tributável com Alíquota Diferenciada', 'PIS'),
('03', 'Operação Tributável com Alíquota por Unidade de Medida de Produto', 'PIS'),
('04', 'Operação Tributável Monofásica - Revenda a Alíquota Zero', 'PIS'),
('05', 'Operação Tributável por Substituição Tributária', 'PIS'),
('06', 'Operação Tributável a Alíquota Zero', 'PIS'),
('07', 'Operação Isenta da Contribuição', 'PIS'),
('08', 'Operação sem Incidência da Contribuição', 'PIS'),
('09', 'Operação com Suspensão da Contribuição', 'PIS'),
('49', 'Outras Operações de Saída', 'PIS'),
('99', 'Outras Operações', 'PIS'),

-- COFINS
('01', 'Operação Tributável com Alíquota Básica', 'COFINS'),
('02', 'Operação Tributável com Alíquota Diferenciada', 'COFINS'),
('03', 'Operação Tributável com Alíquota por Unidade de Medida de Produto', 'COFINS'),
('04', 'Operação Tributável Monofásica - Revenda a Alíquota Zero', 'COFINS'),
('05', 'Operação Tributável por Substituição Tributária', 'COFINS'),
('06', 'Operação Tributável a Alíquota Zero', 'COFINS'),
('07', 'Operação Isenta da Contribuição', 'COFINS'),
('08', 'Operação sem Incidência da Contribuição', 'COFINS'),
('09', 'Operação com Suspensão da Contribuição', 'COFINS'),
('49', 'Outras Operações de Saída', 'COFINS'),
('99', 'Outras Operações', 'COFINS')
ON CONFLICT (codigo) DO NOTHING;
