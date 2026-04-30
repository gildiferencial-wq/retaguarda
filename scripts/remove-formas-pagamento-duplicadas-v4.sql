-- Remover formas de pagamento duplicadas (versão segura com FK)
-- Primeiro, atualizar as referências para apontar para o registro que será mantido

-- Atualizar vendas_pagamentos - mover referências de duplicados para o registro original
UPDATE vendas_pagamentos vp
SET forma_pagamento_id = (
  SELECT fp_keep.id 
  FROM formas_pagamento fp_keep 
  WHERE UPPER(TRIM(fp_keep.descricao)) = UPPER(TRIM((SELECT descricao FROM formas_pagamento WHERE id = vp.forma_pagamento_id)))
  ORDER BY fp_keep.created_at ASC
  LIMIT 1
)
WHERE forma_pagamento_id IN (
  SELECT id FROM formas_pagamento fp
  WHERE EXISTS (
    SELECT 1 FROM formas_pagamento fp2 
    WHERE UPPER(TRIM(fp2.descricao)) = UPPER(TRIM(fp.descricao)) 
    AND fp2.created_at < fp.created_at
  )
);

-- Atualizar contas_pagar - mover referências de duplicados para o registro original
UPDATE contas_pagar cp
SET forma_pagamento_id = (
  SELECT fp_keep.id 
  FROM formas_pagamento fp_keep 
  WHERE UPPER(TRIM(fp_keep.descricao)) = UPPER(TRIM((SELECT descricao FROM formas_pagamento WHERE id = cp.forma_pagamento_id)))
  ORDER BY fp_keep.created_at ASC
  LIMIT 1
)
WHERE forma_pagamento_id IS NOT NULL
AND forma_pagamento_id IN (
  SELECT id FROM formas_pagamento fp
  WHERE EXISTS (
    SELECT 1 FROM formas_pagamento fp2 
    WHERE UPPER(TRIM(fp2.descricao)) = UPPER(TRIM(fp.descricao)) 
    AND fp2.created_at < fp.created_at
  )
);

-- Agora deletar os registros duplicados (mantendo o mais antigo de cada grupo)
DELETE FROM formas_pagamento
WHERE id IN (
  SELECT id FROM (
    SELECT id, ROW_NUMBER() OVER (PARTITION BY UPPER(TRIM(descricao)) ORDER BY created_at ASC) as rn
    FROM formas_pagamento
  ) sub WHERE rn > 1
);

-- Padronizar os nomes das formas de pagamento restantes
UPDATE formas_pagamento SET descricao = 'Cartão de Crédito' WHERE UPPER(TRIM(descricao)) = 'CARTÃO DE CRÉDITO';
UPDATE formas_pagamento SET descricao = 'Cartão de Débito' WHERE UPPER(TRIM(descricao)) = 'CARTÃO DE DÉBITO';
UPDATE formas_pagamento SET descricao = 'Dinheiro' WHERE UPPER(TRIM(descricao)) = 'DINHEIRO';
UPDATE formas_pagamento SET descricao = 'Pix' WHERE UPPER(TRIM(descricao)) IN ('PIX', 'PÌX');
UPDATE formas_pagamento SET descricao = 'Convênio' WHERE UPPER(TRIM(descricao)) = 'CONVÊNIO';
