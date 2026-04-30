-- Remover formas de pagamento duplicadas mantendo apenas uma de cada
-- Primeiro, vamos identificar e deletar duplicatas baseado no nome (case insensitive)

-- Deletar registros duplicados mantendo o primeiro criado (baseado em created_at)
DELETE FROM formas_pagamento
WHERE id IN (
  SELECT id FROM (
    SELECT id,
           ROW_NUMBER() OVER (PARTITION BY LOWER(TRIM(nome)) ORDER BY created_at ASC) as rn
    FROM formas_pagamento
  ) t
  WHERE t.rn > 1
);

-- Padronizar nomes (primeira letra maiúscula)
UPDATE formas_pagamento SET nome = 'Cartão de Crédito' WHERE LOWER(nome) = 'cartão de crédito';
UPDATE formas_pagamento SET nome = 'Cartão de Débito' WHERE LOWER(nome) = 'cartão de débito';
UPDATE formas_pagamento SET nome = 'Dinheiro' WHERE LOWER(nome) = 'dinheiro';
UPDATE formas_pagamento SET nome = 'Pix' WHERE LOWER(nome) = 'pix';
UPDATE formas_pagamento SET nome = 'Convênio' WHERE LOWER(nome) = 'convênio';
UPDATE formas_pagamento SET nome = 'Boleto' WHERE LOWER(nome) = 'boleto';
UPDATE formas_pagamento SET nome = 'Transferência' WHERE LOWER(nome) = 'transferência';
