-- Adicionar campo ocultar_pdv na tabela formas_pagamento
-- Se marcado, a forma de pagamento nao aparecera nos caixas (PDV)

ALTER TABLE formas_pagamento 
ADD COLUMN IF NOT EXISTS ocultar_pdv BOOLEAN DEFAULT FALSE;

COMMENT ON COLUMN formas_pagamento.ocultar_pdv IS 'Se marcado, esta forma de pagamento nao sera exibida no PDV';
