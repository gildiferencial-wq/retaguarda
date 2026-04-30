-- Criar tabela vales_troca para registrar trocas realizadas no PDV
CREATE TABLE IF NOT EXISTS vales_troca (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  empresa_id uuid NOT NULL,
  filial_id uuid,
  venda_id uuid REFERENCES vendas(id),
  numero_cupom varchar,
  operador_id uuid,
  operador_nome varchar,
  valor_total numeric NOT NULL DEFAULT 0,
  produtos jsonb NOT NULL DEFAULT '[]',
  status varchar NOT NULL DEFAULT 'ATIVO',
  observacao text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Indice para busca por empresa e data
CREATE INDEX IF NOT EXISTS idx_vales_troca_empresa ON vales_troca(empresa_id);
CREATE INDEX IF NOT EXISTS idx_vales_troca_created_at ON vales_troca(created_at);
CREATE INDEX IF NOT EXISTS idx_vales_troca_filial ON vales_troca(filial_id);
CREATE INDEX IF NOT EXISTS idx_vales_troca_venda ON vales_troca(venda_id);

-- RLS
ALTER TABLE vales_troca ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Acesso vales_troca" ON vales_troca FOR ALL USING (true) WITH CHECK (true);
