-- Recuperar os 3 pagamentos faltantes de 21/02/2026 (UNIDADE OSASCO -> TESOURARIA)
-- CP#3542: R$ 19.99, CP#3543: R$ 3.10, CP#3544: R$ 175.00

INSERT INTO movimentos_cobranca (empresa_id, local_cobranca_id, filial_id, tipo, valor, saldo_anterior, saldo_posterior, data_movimento, descricao, origem, documento_id, operador_id)
VALUES 
  ('dd087007-8e7e-43ff-ad80-0a232a74fec1', '725c80ad-4173-496c-a884-47ee32227904', 'fa4a8edf-8455-4269-9904-2db7c4294193', 'DEBITO', 19.99, 0, -19.99, '2026-02-21 12:00:00', 'Pgto titulo 01090519 - FORNECEDOR DIVERSOS (CP#3542)', 'CONTAS_PAGAR', NULL, NULL),
  ('dd087007-8e7e-43ff-ad80-0a232a74fec1', '725c80ad-4173-496c-a884-47ee32227904', 'fa4a8edf-8455-4269-9904-2db7c4294193', 'DEBITO', 3.10, -19.99, -23.09, '2026-02-21 12:01:00', 'Pgto titulo 82476 - FORNECEDOR DIVERSOS (CP#3543)', 'CONTAS_PAGAR', NULL, NULL),
  ('dd087007-8e7e-43ff-ad80-0a232a74fec1', '725c80ad-4173-496c-a884-47ee32227904', 'fa4a8edf-8455-4269-9904-2db7c4294193', 'DEBITO', 175.00, -23.09, -198.09, '2026-02-21 12:02:00', 'Pgto titulo 21022026 - FORNECEDOR DIVERSOS (CP#3544)', 'CONTAS_PAGAR', NULL, NULL);
