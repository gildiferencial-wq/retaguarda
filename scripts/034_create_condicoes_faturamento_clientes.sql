-- Criar tabela de Condições de Faturamento (Prazos de Pagamento)
CREATE TABLE IF NOT EXISTS public.condicoes_faturamento (
  id BIGSERIAL PRIMARY KEY,
  codigo INTEGER UNIQUE NOT NULL,
  descricao TEXT NOT NULL,
  qtd_parcelas INTEGER DEFAULT 1,
  intervalo_dias INTEGER DEFAULT 30,
  entrada BOOLEAN DEFAULT false,
  percentual_entrada DECIMAL(5,2) DEFAULT 0,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Criar tabela de Clientes
CREATE TABLE IF NOT EXISTS public.clientes (
  id BIGSERIAL PRIMARY KEY,
  codigo INTEGER UNIQUE NOT NULL,
  tipo_pessoa VARCHAR(2) DEFAULT 'F' CHECK (tipo_pessoa IN ('F', 'J')), -- F=Física, J=Jurídica
  cpf_cnpj VARCHAR(18) UNIQUE,
  nome_razao_social TEXT NOT NULL,
  nome_fantasia TEXT,
  
  -- Endereço
  endereco TEXT,
  numero VARCHAR(20),
  complemento TEXT,
  bairro VARCHAR(100),
  cidade VARCHAR(100),
  estado VARCHAR(2),
  cep VARCHAR(10),
  
  -- Contatos
  telefone VARCHAR(20),
  celular VARCHAR(20),
  email VARCHAR(255),
  
  -- Documentos
  rg_ie VARCHAR(50),
  inscricao_municipal VARCHAR(50),
  
  -- Dados Fiscais
  cfop_id BIGINT REFERENCES public.cfop(id),
  cst_id BIGINT REFERENCES public.cst(id),
  aliquota_icms DECIMAL(5,2) DEFAULT 0,
  
  -- Comercial
  condicao_faturamento_id BIGINT REFERENCES public.condicoes_faturamento(id),
  limite_credito DECIMAL(15,2) DEFAULT 0,
  observacoes TEXT,
  
  -- Controle
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_clientes_codigo ON public.clientes(codigo);
CREATE INDEX IF NOT EXISTS idx_clientes_cpf_cnpj ON public.clientes(cpf_cnpj);
CREATE INDEX IF NOT EXISTS idx_clientes_nome ON public.clientes(nome_razao_social);
CREATE INDEX IF NOT EXISTS idx_clientes_ativo ON public.clientes(ativo);
CREATE INDEX IF NOT EXISTS idx_condicoes_faturamento_codigo ON public.condicoes_faturamento(codigo);

-- RLS
ALTER TABLE public.condicoes_faturamento ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para Condições de Faturamento
DROP POLICY IF EXISTS "Permitir leitura condicoes_faturamento" ON public.condicoes_faturamento;
CREATE POLICY "Permitir leitura condicoes_faturamento" ON public.condicoes_faturamento FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Permitir inserção condicoes_faturamento" ON public.condicoes_faturamento;
CREATE POLICY "Permitir inserção condicoes_faturamento" ON public.condicoes_faturamento FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir atualização condicoes_faturamento" ON public.condicoes_faturamento;
CREATE POLICY "Permitir atualização condicoes_faturamento" ON public.condicoes_faturamento FOR UPDATE TO authenticated USING (true);

DROP POLICY IF EXISTS "Permitir exclusão condicoes_faturamento" ON public.condicoes_faturamento;
CREATE POLICY "Permitir exclusão condicoes_faturamento" ON public.condicoes_faturamento FOR DELETE TO authenticated USING (true);

-- Políticas RLS para Clientes
DROP POLICY IF EXISTS "Permitir leitura clientes" ON public.clientes;
CREATE POLICY "Permitir leitura clientes" ON public.clientes FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Permitir inserção clientes" ON public.clientes;
CREATE POLICY "Permitir inserção clientes" ON public.clientes FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Permitir atualização clientes" ON public.clientes;
CREATE POLICY "Permitir atualização clientes" ON public.clientes FOR UPDATE TO authenticated USING (true);

DROP POLICY IF EXISTS "Permitir exclusão clientes" ON public.clientes;
CREATE POLICY "Permitir exclusão clientes" ON public.clientes FOR DELETE TO authenticated USING (true);

-- Registros de exemplo - Condições de Faturamento
INSERT INTO public.condicoes_faturamento (codigo, descricao, qtd_parcelas, intervalo_dias, entrada, percentual_entrada) VALUES
(1, 'À VISTA', 1, 0, false, 0),
(2, '30 DIAS', 1, 30, false, 0),
(3, '2X SEM ENTRADA (30/60)', 2, 30, false, 0),
(4, '3X COM ENTRADA (0/30/60)', 3, 30, true, 33.33),
(5, '30/60/90', 3, 30, false, 0),
(6, '7 DIAS', 1, 7, false, 0),
(7, '15 DIAS', 1, 15, false, 0),
(8, '45 DIAS', 1, 45, false, 0)
ON CONFLICT (codigo) DO NOTHING;
