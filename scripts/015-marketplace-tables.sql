-- =====================================================
-- TABELAS PARA INTEGRAÇÃO COM MARKETPLACES
-- TikTok Shop, Mercado Livre, Shopee, Amazon, iFood
-- =====================================================

-- 1. Tabela de configuração de marketplaces por empresa
CREATE TABLE IF NOT EXISTS marketplace_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  marketplace VARCHAR(50) NOT NULL, -- 'MERCADO_LIVRE', 'SHOPEE', 'TIKTOK', 'AMAZON', 'IFOOD'
  nome_loja VARCHAR(255),
  
  -- Credenciais OAuth
  client_id VARCHAR(255),
  client_secret VARCHAR(255),
  access_token TEXT,
  refresh_token TEXT,
  token_expires_at TIMESTAMPTZ,
  
  -- Configurações
  seller_id VARCHAR(100),
  sandbox BOOLEAN DEFAULT false,
  sincronizar_estoque BOOLEAN DEFAULT true,
  sincronizar_precos BOOLEAN DEFAULT true,
  sincronizar_pedidos BOOLEAN DEFAULT true,
  markup_percentual DECIMAL(5,2) DEFAULT 0,
  
  -- Status
  ativo BOOLEAN DEFAULT true,
  ultima_sincronizacao TIMESTAMPTZ,
  status_conexao VARCHAR(50) DEFAULT 'DESCONECTADO', -- 'CONECTADO', 'DESCONECTADO', 'ERRO'
  mensagem_erro TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(empresa_id, marketplace)
);

-- 2. Tabela de produtos vinculados aos marketplaces
CREATE TABLE IF NOT EXISTS marketplace_produtos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  produto_id UUID NOT NULL REFERENCES produtos(id) ON DELETE CASCADE,
  marketplace_config_id UUID NOT NULL REFERENCES marketplace_config(id) ON DELETE CASCADE,
  
  -- IDs no marketplace
  marketplace_item_id VARCHAR(100),
  marketplace_sku VARCHAR(100),
  marketplace_url TEXT,
  
  -- Preço e estoque no marketplace
  preco_marketplace DECIMAL(15,2),
  estoque_marketplace INTEGER DEFAULT 0,
  
  -- Status
  status VARCHAR(50) DEFAULT 'PENDENTE', -- 'PENDENTE', 'PUBLICADO', 'PAUSADO', 'ERRO', 'EXCLUIDO'
  mensagem_erro TEXT,
  
  -- Sincronização
  ultima_sincronizacao_estoque TIMESTAMPTZ,
  ultima_sincronizacao_preco TIMESTAMPTZ,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(produto_id, marketplace_config_id)
);

-- 3. Tabela de pedidos dos marketplaces
CREATE TABLE IF NOT EXISTS marketplace_pedidos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  filial_id UUID REFERENCES filiais(id),
  marketplace_config_id UUID NOT NULL REFERENCES marketplace_config(id) ON DELETE CASCADE,
  
  -- Identificação do pedido
  marketplace VARCHAR(50) NOT NULL,
  marketplace_order_id VARCHAR(100) NOT NULL,
  marketplace_order_number VARCHAR(100),
  
  -- Dados do comprador
  comprador_nome VARCHAR(255),
  comprador_cpf_cnpj VARCHAR(20),
  comprador_email VARCHAR(255),
  comprador_telefone VARCHAR(30),
  comprador_marketplace_id VARCHAR(100),
  
  -- Endereço de entrega
  endereco_cep VARCHAR(10),
  endereco_logradouro VARCHAR(255),
  endereco_numero VARCHAR(20),
  endereco_complemento VARCHAR(100),
  endereco_bairro VARCHAR(100),
  endereco_cidade VARCHAR(100),
  endereco_uf VARCHAR(2),
  
  -- Valores
  valor_produtos DECIMAL(15,2) DEFAULT 0,
  valor_frete DECIMAL(15,2) DEFAULT 0,
  valor_desconto DECIMAL(15,2) DEFAULT 0,
  valor_total DECIMAL(15,2) DEFAULT 0,
  
  -- Datas
  data_pedido TIMESTAMPTZ,
  data_aprovacao TIMESTAMPTZ,
  data_envio TIMESTAMPTZ,
  data_entrega TIMESTAMPTZ,
  prazo_envio TIMESTAMPTZ,
  
  -- Envio/Frete
  tipo_frete VARCHAR(100),
  codigo_rastreio VARCHAR(100),
  etiqueta_url TEXT,
  
  -- Status
  status_marketplace VARCHAR(50), -- Status original do marketplace
  status_interno VARCHAR(50) DEFAULT 'NOVO', -- 'NOVO', 'SEPARACAO', 'FATURADO', 'ENVIADO', 'ENTREGUE', 'CANCELADO'
  
  -- Vínculo com sistema
  cliente_id BIGINT REFERENCES clientes(id),
  venda_id UUID REFERENCES vendas(id),
  nfe_id BIGINT,
  romaneio_id UUID,
  
  -- Observações
  observacao TEXT,
  observacao_interna TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(marketplace_config_id, marketplace_order_id)
);

-- 4. Tabela de itens dos pedidos marketplace
CREATE TABLE IF NOT EXISTS marketplace_pedido_itens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  marketplace_pedido_id UUID NOT NULL REFERENCES marketplace_pedidos(id) ON DELETE CASCADE,
  
  -- Identificação do item
  marketplace_item_id VARCHAR(100),
  marketplace_sku VARCHAR(100),
  
  -- Produto vinculado
  produto_id UUID REFERENCES produtos(id),
  
  -- Dados do item
  descricao VARCHAR(500),
  quantidade DECIMAL(15,3) NOT NULL,
  valor_unitario DECIMAL(15,2) NOT NULL,
  valor_total DECIMAL(15,2) NOT NULL,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Tabela de log de sincronização
CREATE TABLE IF NOT EXISTS marketplace_sync_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  marketplace_config_id UUID REFERENCES marketplace_config(id) ON DELETE CASCADE,
  
  tipo VARCHAR(50) NOT NULL, -- 'PEDIDOS', 'ESTOQUE', 'PRECOS', 'PRODUTOS', 'TOKEN'
  direcao VARCHAR(20) NOT NULL, -- 'ENTRADA', 'SAIDA'
  
  status VARCHAR(50) NOT NULL, -- 'SUCESSO', 'ERRO', 'PARCIAL'
  registros_processados INTEGER DEFAULT 0,
  registros_erro INTEGER DEFAULT 0,
  
  detalhes JSONB,
  mensagem_erro TEXT,
  
  iniciado_em TIMESTAMPTZ DEFAULT NOW(),
  finalizado_em TIMESTAMPTZ,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Tabela de tabelas de preço por marketplace
CREATE TABLE IF NOT EXISTS marketplace_tabela_precos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  marketplace_config_id UUID NOT NULL REFERENCES marketplace_config(id) ON DELETE CASCADE,
  tabela_preco_id BIGINT REFERENCES tabelas_precos(id),
  
  nome VARCHAR(100) NOT NULL,
  tipo_calculo VARCHAR(50) DEFAULT 'PERCENTUAL', -- 'PERCENTUAL', 'VALOR_FIXO', 'TABELA_VINCULADA'
  valor_ajuste DECIMAL(15,2) DEFAULT 0,
  ativo BOOLEAN DEFAULT true,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_marketplace_config_empresa ON marketplace_config(empresa_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_produtos_empresa ON marketplace_produtos(empresa_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_produtos_produto ON marketplace_produtos(produto_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_pedidos_empresa ON marketplace_pedidos(empresa_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_pedidos_status ON marketplace_pedidos(status_interno);
CREATE INDEX IF NOT EXISTS idx_marketplace_pedidos_data ON marketplace_pedidos(data_pedido);
CREATE INDEX IF NOT EXISTS idx_marketplace_sync_log_empresa ON marketplace_sync_log(empresa_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_sync_log_config ON marketplace_sync_log(marketplace_config_id);

-- Habilitar RLS
ALTER TABLE marketplace_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_pedido_itens ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_sync_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_tabela_precos ENABLE ROW LEVEL SECURITY;

-- Policies para marketplace_config
DROP POLICY IF EXISTS "Permitir acesso marketplace_config" ON marketplace_config;
CREATE POLICY "Permitir acesso marketplace_config" ON marketplace_config FOR ALL USING (true);

-- Policies para marketplace_produtos
DROP POLICY IF EXISTS "Permitir acesso marketplace_produtos" ON marketplace_produtos;
CREATE POLICY "Permitir acesso marketplace_produtos" ON marketplace_produtos FOR ALL USING (true);

-- Policies para marketplace_pedidos
DROP POLICY IF EXISTS "Permitir acesso marketplace_pedidos" ON marketplace_pedidos;
CREATE POLICY "Permitir acesso marketplace_pedidos" ON marketplace_pedidos FOR ALL USING (true);

-- Policies para marketplace_pedido_itens
DROP POLICY IF EXISTS "Permitir acesso marketplace_pedido_itens" ON marketplace_pedido_itens;
CREATE POLICY "Permitir acesso marketplace_pedido_itens" ON marketplace_pedido_itens FOR ALL USING (true);

-- Policies para marketplace_sync_log
DROP POLICY IF EXISTS "Permitir acesso marketplace_sync_log" ON marketplace_sync_log;
CREATE POLICY "Permitir acesso marketplace_sync_log" ON marketplace_sync_log FOR ALL USING (true);

-- Policies para marketplace_tabela_precos
DROP POLICY IF EXISTS "Permitir acesso marketplace_tabela_precos" ON marketplace_tabela_precos;
CREATE POLICY "Permitir acesso marketplace_tabela_precos" ON marketplace_tabela_precos FOR ALL USING (true);
