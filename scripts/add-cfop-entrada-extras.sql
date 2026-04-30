-- Adicionar CFOPs de entrada extras: 1101, 2101 e 6101
-- Esses CFOPs são usados para mapeamento fiscal na entrada de notas
-- Tabela cfop tem colunas: id, codigo, descricao, tipo, aplicacao, ativo (sem created_at/updated_at)

-- 1101 - Compra para industrialização ou produção rural (operação interna/estadual)
INSERT INTO cfop (id, codigo, descricao, tipo, ativo)
VALUES (gen_random_uuid(), '1101', 'Compra para industrializacao ou producao rural', 'ENTRADA', true)
ON CONFLICT (codigo) DO UPDATE SET ativo = true;

-- 2101 - Compra para industrialização ou produção rural (operação interestadual)
INSERT INTO cfop (id, codigo, descricao, tipo, ativo)
VALUES (gen_random_uuid(), '2101', 'Compra para industrializacao ou producao rural (interestadual)', 'ENTRADA', true)
ON CONFLICT (codigo) DO UPDATE SET ativo = true;

-- 6101 - Venda de produção do estabelecimento (para mapeamento de devolução interestadual)
INSERT INTO cfop (id, codigo, descricao, tipo, ativo)
VALUES (gen_random_uuid(), '6101', 'Venda de producao do estabelecimento', 'ENTRADA', true)
ON CONFLICT (codigo) DO UPDATE SET ativo = true;

-- Garantir que os CFOPs 1102 e 2102 existentes estão ativos
UPDATE cfop SET ativo = true WHERE codigo IN ('1102', '2102') AND tipo = 'ENTRADA';
