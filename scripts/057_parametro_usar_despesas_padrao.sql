-- Adicionar coluna para usar tipos de despesa padrão do sistema
ALTER TABLE parametros_compartilhamento
ADD COLUMN IF NOT EXISTS usar_despesas_padrao boolean DEFAULT false;

-- Adicionar comentário explicativo
COMMENT ON COLUMN parametros_compartilhamento.usar_despesas_padrao IS 'Se true, mostra os tipos de despesa padrão do sistema além dos próprios';
