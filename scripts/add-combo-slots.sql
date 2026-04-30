-- Adicionar campo numero_slots na tabela composicoes
ALTER TABLE composicoes ADD COLUMN IF NOT EXISTS numero_slots INTEGER DEFAULT 0;

-- Criar tabela para os slots do combo (cada slot representa uma posição onde o cliente pode escolher)
CREATE TABLE IF NOT EXISTS composicoes_slots (
  id BIGSERIAL PRIMARY KEY,
  composicao_id BIGINT NOT NULL REFERENCES composicoes(id) ON DELETE CASCADE,
  numero_slot INTEGER NOT NULL, -- 1, 2, 3, 4...
  nome_slot VARCHAR(100), -- Ex: "Item 1", "Escolha 1", etc
  quantidade_slot NUMERIC DEFAULT 1, -- Quantidade deste slot no combo
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(composicao_id, numero_slot)
);

-- Criar tabela para os produtos de cada slot (produtos intercambiáveis/família)
CREATE TABLE IF NOT EXISTS composicoes_slots_produtos (
  id BIGSERIAL PRIMARY KEY,
  slot_id BIGINT NOT NULL REFERENCES composicoes_slots(id) ON DELETE CASCADE,
  produto_id UUID NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
  preco_unitario NUMERIC,
  ordem INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(slot_id, produto_id)
);

-- Habilitar RLS
ALTER TABLE composicoes_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE composicoes_slots_produtos ENABLE ROW LEVEL SECURITY;

-- Políticas de acesso
CREATE POLICY "Acesso composicoes_slots" ON composicoes_slots FOR ALL USING (true);
CREATE POLICY "Acesso composicoes_slots_produtos" ON composicoes_slots_produtos FOR ALL USING (true);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_composicoes_slots_composicao ON composicoes_slots(composicao_id);
CREATE INDEX IF NOT EXISTS idx_composicoes_slots_produtos_slot ON composicoes_slots_produtos(slot_id);
