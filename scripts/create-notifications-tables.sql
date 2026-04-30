-- Tabela para armazenar subscricoes push dos clientes
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id BIGSERIAL PRIMARY KEY,
  empresa_id BIGINT REFERENCES empresas(id),
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  cliente_nome TEXT,
  cliente_telefone TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(endpoint)
);

-- Tabela para armazenar notificacoes enviadas (e exibir no sino)
CREATE TABLE IF NOT EXISTS notificacoes (
  id BIGSERIAL PRIMARY KEY,
  empresa_id BIGINT REFERENCES empresas(id),
  titulo TEXT NOT NULL,
  mensagem TEXT NOT NULL,
  imagem_url TEXT,
  url TEXT,
  tipo TEXT DEFAULT 'OFERTA',
  enviada_em TIMESTAMPTZ DEFAULT NOW(),
  total_enviados INT DEFAULT 0
);
