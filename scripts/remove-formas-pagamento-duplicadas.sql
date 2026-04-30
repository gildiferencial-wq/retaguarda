-- Identificar e remover formas de pagamento duplicadas mantendo apenas o registro mais antigo (menor ID)

-- Primeiro, vamos ver as duplicatas
-- SELECT nome, COUNT(*) as qtd FROM formas_pagamento GROUP BY UPPER(nome) HAVING COUNT(*) > 1;

-- Deletar duplicatas mantendo o registro com menor ID para cada nome (case-insensitive)
DELETE FROM formas_pagamento
WHERE id NOT IN (
  SELECT MIN(id)
  FROM formas_pagamento
  GROUP BY UPPER(nome)
);

-- Padronizar nomes com primeira letra maiúscula
UPDATE formas_pagamento SET nome = 'Pix' WHERE UPPER(nome) = 'PIX';
UPDATE formas_pagamento SET nome = 'Dinheiro' WHERE UPPER(nome) = 'DINHEIRO';
UPDATE formas_pagamento SET nome = 'Cartão de Crédito' WHERE UPPER(nome) = 'CARTÃO DE CRÉDITO';
UPDATE formas_pagamento SET nome = 'Cartão de Débito' WHERE UPPER(nome) = 'CARTÃO DE DÉBITO';
UPDATE formas_pagamento SET nome = 'Convênio' WHERE UPPER(nome) = 'CONVÊNIO';
