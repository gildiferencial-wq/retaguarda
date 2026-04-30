-- Tabela para armazenar saldos por filial em cada local de cobranca
CREATE TABLE IF NOT EXISTS saldos_local_cobranca (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  local_cobranca_id UUID NOT NULL REFERENCES locais_cobranca(id) ON DELETE CASCADE,
  filial_id UUID REFERENCES filiais(id) ON DELETE SET NULL,
  saldo_atual NUMERIC(15,2) DEFAULT 0,
  saldo_inicial NUMERIC(15,2) DEFAULT 0,
  data_saldo_inicial DATE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(local_cobranca_id, filial_id)
);

-- Indice para busca rapida
CREATE INDEX IF NOT EXISTS idx_saldos_local_filial ON saldos_local_cobranca(local_cobranca_id, filial_id);

-- Desabilitar RLS para simplificar
ALTER TABLE saldos_local_cobranca ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all for saldos_local_cobranca" ON saldos_local_cobranca
  FOR ALL USING (true) WITH CHECK (true);
