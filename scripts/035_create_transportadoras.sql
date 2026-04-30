-- Criar tabela de transportadoras
CREATE TABLE IF NOT EXISTS public.transportadoras (
  id BIGSERIAL PRIMARY KEY,
  codigo INTEGER UNIQUE NOT NULL,
  tipo_pessoa VARCHAR(1) DEFAULT 'J' CHECK (tipo_pessoa IN ('F', 'J')),
  cpf_cnpj VARCHAR(18) NOT NULL,
  ie_rg VARCHAR(20),
  nome_razao_social TEXT NOT NULL,
  fantasia TEXT,
  endereco TEXT,
  numero VARCHAR(10),
  complemento TEXT,
  bairro VARCHAR(100),
  cidade VARCHAR(100),
  uf VARCHAR(2),
  cep VARCHAR(10),
  telefone VARCHAR(20),
  celular VARCHAR(20),
  email VARCHAR(255),
  placa_veiculo VARCHAR(10),
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Adicionar campos de endereço de cobrança e entrega na tabela clientes
ALTER TABLE public.clientes
ADD COLUMN IF NOT EXISTS endereco_cobranca_igual BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS endereco_cobranca TEXT,
ADD COLUMN IF NOT EXISTS numero_cobranca VARCHAR(10),
ADD COLUMN IF NOT EXISTS complemento_cobranca TEXT,
ADD COLUMN IF NOT EXISTS bairro_cobranca VARCHAR(100),
ADD COLUMN IF NOT EXISTS cidade_cobranca VARCHAR(100),
ADD COLUMN IF NOT EXISTS uf_cobranca VARCHAR(2),
ADD COLUMN IF NOT EXISTS cep_cobranca VARCHAR(10),
ADD COLUMN IF NOT EXISTS endereco_entrega_igual BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS endereco_entrega TEXT,
ADD COLUMN IF NOT EXISTS numero_entrega VARCHAR(10),
ADD COLUMN IF NOT EXISTS complemento_entrega TEXT,
ADD COLUMN IF NOT EXISTS bairro_entrega VARCHAR(100),
ADD COLUMN IF NOT EXISTS cidade_entrega VARCHAR(100),
ADD COLUMN IF NOT EXISTS uf_entrega VARCHAR(2),
ADD COLUMN IF NOT EXISTS cep_entrega VARCHAR(10),
ADD COLUMN IF NOT EXISTS transportadora_id BIGINT REFERENCES public.transportadoras(id);

-- Índices
CREATE INDEX IF NOT EXISTS idx_transportadoras_codigo ON public.transportadoras(codigo);
CREATE INDEX IF NOT EXISTS idx_transportadoras_cnpj ON public.transportadoras(cpf_cnpj);

-- RLS
ALTER TABLE public.transportadoras ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Permitir leitura transportadoras" ON public.transportadoras FOR SELECT TO authenticated USING (true);
CREATE POLICY "Permitir inserção transportadoras" ON public.transportadoras FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Permitir atualização transportadoras" ON public.transportadoras FOR UPDATE TO authenticated USING (true);

-- Dados de exemplo
INSERT INTO public.transportadoras (codigo, tipo_pessoa, cpf_cnpj, nome_razao_social, fantasia, cidade, uf) VALUES
(1, 'J', '12.345.678/0001-90', 'TRANSPORTADORA RAPIDA LTDA', 'RAPIDA', 'São Paulo', 'SP'),
(2, 'J', '98.765.432/0001-10', 'LOGISTICA EXPRESSA S/A', 'EXPRESSA', 'São Paulo', 'SP')
ON CONFLICT (codigo) DO NOTHING;
