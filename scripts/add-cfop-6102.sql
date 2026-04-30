-- Adicionar CFOP 6102 de entrada
-- 6102 - Venda de mercadoria adquirida ou recebida de terceiros (interestadual)

INSERT INTO cfop (id, codigo, descricao, tipo, ativo)
VALUES (gen_random_uuid(), '6102', 'Venda de mercadoria adquirida ou recebida de terceiros', 'ENTRADA', true)
ON CONFLICT (codigo) DO UPDATE SET ativo = true;
