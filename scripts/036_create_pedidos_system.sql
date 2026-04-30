-- Criar tabela de representantes
CREATE TABLE IF NOT EXISTS public.representantes (
  id BIGSERIAL PRIMARY KEY,
  codigo INTEGER UNIQUE NOT NULL,
  tipo_pessoa VARCHAR(1) DEFAULT 'F' CHECK (tipo_pessoa IN ('F', 'J')),
  cpf_cnpj VARCHAR(18) NOT NULL,
  ie_rg VARCHAR(20),
  nome TEXT NOT NULL,
  telefone VARCHAR(20),
  celular VARCHAR(20),
  email VARCHAR(255),
  comissao_percentual DECIMAL(5,2) DEFAULT 0,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Criar tabela de pedidos
CREATE TABLE IF NOT EXISTS public.pedidos (
  id BIGSERIAL PRIMARY KEY,
  numero_pedido INTEGER UNIQUE NOT NULL,
  identif_carga VARCHAR(50),
  cliente_id BIGINT REFERENCES public.clientes(id) NOT NULL,
  representante_id BIGINT REFERENCES public.representantes(id),
  data_pedido DATE NOT NULL DEFAULT CURRENT_DATE,
  data_entrega DATE,
  prev_entrega DATE,
  situacao VARCHAR(30) DEFAULT 'DIGITACAO' CHECK (situacao IN ('DIGITACAO', 'ENCERRADO', 'LIBERADO_NORMAL', 'LIBERADO_PARCIAL', 'CANCELADO', 'FATURADO')),
  valor_total DECIMAL(15,2) DEFAULT 0,
  valor_desconto DECIMAL(15,2) DEFAULT 0,
  valor_faturado DECIMAL(15,2) DEFAULT 0,
  quantidade_itens INTEGER DEFAULT 0,
  observacoes TEXT,
  nota_fiscal VARCHAR(20),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Criar tabela de itens de pedidos
CREATE TABLE IF NOT EXISTS public.pedidos_itens (
  id BIGSERIAL PRIMARY KEY,
  pedido_id BIGINT REFERENCES public.pedidos(id) ON DELETE CASCADE NOT NULL,
  codigo_produto VARCHAR(50) NOT NULL,
  descricao TEXT NOT NULL,
  quantidade_pedido DECIMAL(15,3) NOT NULL,
  quantidade_entregue DECIMAL(15,3) DEFAULT 0,
  preco_unitario DECIMAL(15,2) NOT NULL,
  desconto_percentual DECIMAL(5,2) DEFAULT 0,
  valor_faturado DECIMAL(15,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_pedidos_numero ON public.pedidos(numero_pedido);
CREATE INDEX IF NOT EXISTS idx_pedidos_cliente ON public.pedidos(cliente_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_representante ON public.pedidos(representante_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_situacao ON public.pedidos(situacao);
CREATE INDEX IF NOT EXISTS idx_pedidos_data ON public.pedidos(data_pedido);
CREATE INDEX IF NOT EXISTS idx_pedidos_itens_pedido ON public.pedidos_itens(pedido_id);
CREATE INDEX IF NOT EXISTS idx_representantes_codigo ON public.representantes(codigo);

-- RLS
ALTER TABLE public.representantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedidos_itens ENABLE ROW LEVEL SECURITY;

-- Políticas
CREATE POLICY "Permitir leitura representantes" ON public.representantes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Permitir inserção representantes" ON public.representantes FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Permitir leitura pedidos" ON public.pedidos FOR SELECT TO authenticated USING (true);
CREATE POLICY "Permitir inserção pedidos" ON public.pedidos FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Permitir atualização pedidos" ON public.pedidos FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Permitir leitura itens" ON public.pedidos_itens FOR SELECT TO authenticated USING (true);
CREATE POLICY "Permitir inserção itens" ON public.pedidos_itens FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Permitir atualização itens" ON public.pedidos_itens FOR UPDATE TO authenticated WITH CHECK (true);

-- Dados de exemplo
INSERT INTO public.representantes (codigo, tipo_pessoa, cpf_cnpj, nome, celular, comissao_percentual) VALUES
(1, 'F', '123.456.789-00', 'JOSE SILVA', '(11) 98765-4321', 5.00),
(2, 'F', '987.654.321-00', 'MARIA SANTOS', '(11) 91234-5678', 5.00)
ON CONFLICT (codigo) DO NOTHING;
