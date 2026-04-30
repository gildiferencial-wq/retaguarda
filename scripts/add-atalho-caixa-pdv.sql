-- Adicionar coluna atalho_caixa_pdv na tabela parametros_compartilhamento
ALTER TABLE parametros_compartilhamento 
ADD COLUMN IF NOT EXISTS atalho_caixa_pdv BOOLEAN DEFAULT false;

-- Comentário explicativo
COMMENT ON COLUMN parametros_compartilhamento.atalho_caixa_pdv IS 'Se true, após login o sistema redireciona automaticamente para o PDV';
