-- Adicionar campo para local de cobrança de ORIGEM do caixa inicial
-- Quando o operador abre o caixa com valor inicial, esse valor é RETIRADO do local de cobrança origem
-- Similar à sangria que CREDITA no local de cobrança destino

-- Adicionar coluna na tabela configuracoes_pdv
ALTER TABLE configuracoes_pdv 
ADD COLUMN IF NOT EXISTS local_cobranca_origem_caixa_id UUID REFERENCES locais_cobranca(id);

-- Adicionar comentário explicativo
COMMENT ON COLUMN configuracoes_pdv.local_cobranca_origem_caixa_id IS 'Local de cobrança de ORIGEM do valor do caixa inicial. Quando o caixa é aberto, o valor inicial é DEBITADO deste local.';

-- Também adicionar na tabela caixas para permitir configuração por caixa
ALTER TABLE caixas 
ADD COLUMN IF NOT EXISTS local_cobranca_origem_caixa_id UUID REFERENCES locais_cobranca(id);

COMMENT ON COLUMN caixas.local_cobranca_origem_caixa_id IS 'Local de cobrança de ORIGEM do valor do caixa inicial para este caixa específico.';
