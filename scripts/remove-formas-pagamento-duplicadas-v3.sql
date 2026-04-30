-- Remover formas de pagamento duplicadas mantendo uma de cada
-- A coluna é "descricao" não "nome"

-- Primeiro, ver os duplicados (baseado em UPPER da descrição)
-- DELETE das duplicatas mantendo o registro mais antigo (por created_at)
DELETE FROM formas_pagamento
WHERE id IN (
  SELECT id FROM (
    SELECT id,
           ROW_NUMBER() OVER (PARTITION BY UPPER(descricao) ORDER BY created_at) as rn
    FROM formas_pagamento
  ) sub
  WHERE rn > 1
);

-- Padronizar nomes com capitalização correta (primeira letra maiúscula)
UPDATE formas_pagamento SET descricao = 'Cartão de Crédito' WHERE UPPER(descricao) = 'CARTÃO DE CRÉDITO';
UPDATE formas_pagamento SET descricao = 'Cartão de Débito' WHERE UPPER(descricao) = 'CARTÃO DE DÉBITO';
UPDATE formas_pagamento SET descricao = 'Dinheiro' WHERE UPPER(descricao) = 'DINHEIRO';
UPDATE formas_pagamento SET descricao = 'Pix' WHERE UPPER(descricao) = 'PIX';
UPDATE formas_pagamento SET descricao = 'Convênio' WHERE UPPER(descricao) = 'CONVÊNIO' OR UPPER(descricao) = 'CONVENIO';
