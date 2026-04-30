-- Adicionar campos para pagamento parcial em contas a pagar
ALTER TABLE contas_pagar 
ADD COLUMN IF NOT EXISTS acrescimos numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS valor_complemento numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS titulo_origem_id bigint REFERENCES contas_pagar(id);

-- Adicionar campos para pagamento parcial em contas a receber
ALTER TABLE contas_receber 
ADD COLUMN IF NOT EXISTS juros numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS acrescimos numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS descontos numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS valor_complemento numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS titulo_origem_id bigint REFERENCES contas_receber(id);

-- Criar índices para performance
CREATE INDEX IF NOT EXISTS idx_contas_pagar_titulo_origem ON contas_pagar(titulo_origem_id);
CREATE INDEX IF NOT EXISTS idx_contas_receber_titulo_origem ON contas_receber(titulo_origem_id);
