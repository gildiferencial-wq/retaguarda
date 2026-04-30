-- ==================================================================
-- SCRIPT COMPLETO: Cria tabelas faltantes e recria políticas RLS
-- ==================================================================

-- 1. CRIAR TABELAS FALTANTES
-- ==================================================================

-- Tabela de Empresa
CREATE TABLE IF NOT EXISTS empresa (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    razao_social VARCHAR(255) NOT NULL,
    nome_fantasia VARCHAR(255),
    cnpj VARCHAR(14) UNIQUE NOT NULL,
    inscricao_estadual VARCHAR(20),
    inscricao_municipal VARCHAR(20),
    
    -- Endereço
    logradouro VARCHAR(255),
    numero VARCHAR(10),
    complemento VARCHAR(100),
    bairro VARCHAR(100),
    cidade VARCHAR(100),
    uf CHAR(2),
    cep VARCHAR(8),
    
    -- Contato
    telefone VARCHAR(15),
    email VARCHAR(255),
    
    -- Configurações Fiscais NFCe
    certificado_digital TEXT,
    senha_certificado VARCHAR(255),
    csc_id VARCHAR(10),
    csc_token VARCHAR(100),
    ambiente_nfce VARCHAR(20) DEFAULT 'homologacao', -- homologacao ou producao
    serie_nfce INTEGER DEFAULT 1,
    numero_ultimo_nfce INTEGER DEFAULT 0,
    
    -- Horário de Funcionamento
    horario_abertura TIME,
    horario_fechamento TIME,
    
    ativo BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabela de Impressoras
CREATE TABLE IF NOT EXISTS impressoras (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    empresa_id UUID REFERENCES empresa(id),
    nome VARCHAR(100) NOT NULL,
    tipo VARCHAR(50) NOT NULL, -- 'cupom_fiscal', 'etiqueta', 'nao_fiscal'
    marca VARCHAR(50),
    modelo VARCHAR(100),
    
    -- Configurações de Conexão
    tipo_conexao VARCHAR(20) NOT NULL, -- 'usb', 'rede', 'serial'
    endereco_ip VARCHAR(15),
    porta INTEGER,
    porta_serial VARCHAR(20),
    
    -- Configurações de Impressão
    largura_papel INTEGER DEFAULT 80, -- em mm
    colunas INTEGER DEFAULT 48,
    cortar_papel BOOLEAN DEFAULT true,
    abrir_gaveta BOOLEAN DEFAULT true,
    
    ativa BOOLEAN DEFAULT true,
    padrao BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tabela de Configuração TEF
CREATE TABLE IF NOT EXISTS tef_config (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    empresa_id UUID REFERENCES empresa(id),
    forma_pagamento_id UUID REFERENCES formas_pagamento(id),
    
    nome VARCHAR(100) NOT NULL,
    administradora VARCHAR(100), -- 'Cielo', 'Rede', 'Stone', etc
    tipo_integracao VARCHAR(50), -- 'sitef', 'tef_discado', 'api'
    
    -- Configurações da Integração
    caminho_executavel TEXT,
    endereco_ip VARCHAR(15),
    porta INTEGER,
    codigo_loja VARCHAR(50),
    terminal VARCHAR(50),
    
    -- Credenciais API
    api_key TEXT,
    api_secret TEXT,
    merchant_id VARCHAR(100),
    
    ativo BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. REMOVER E RECRIAR POLÍTICAS RLS (Simples e sem recursão)
-- ==================================================================

-- Desabilitar RLS temporariamente para limpar
ALTER TABLE IF EXISTS empresa DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS impressoras DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS tef_config DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS produtos DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS cfop DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS cst_icms DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS cst_pis_cofins DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS ncm DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS operadores DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS formas_pagamento DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS vendas DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS vendas_itens DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS vendas_pagamentos DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS caixas DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS sangrias DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS fechamentos_caixa DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS ocorrencias DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS despesas DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS tesouraria DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS nfce DISABLE ROW LEVEL SECURITY;

-- Remover todas as políticas existentes
DROP POLICY IF EXISTS "Todos podem ver CFOP" ON cfop;
DROP POLICY IF EXISTS "Todos podem ver CST ICMS" ON cst_icms;
DROP POLICY IF EXISTS "Todos podem ver CST PIS/COFINS" ON cst_pis_cofins;
DROP POLICY IF EXISTS "Todos podem ver NCM" ON ncm;
DROP POLICY IF EXISTS "Todos podem ver empresa" ON empresa;
DROP POLICY IF EXISTS "Gerentes podem atualizar empresa" ON empresa;
DROP POLICY IF EXISTS "Todos podem ver impressoras" ON impressoras;
DROP POLICY IF EXISTS "Gerentes podem gerenciar impressoras" ON impressoras;
DROP POLICY IF EXISTS "Todos podem ver TEF config" ON tef_config;
DROP POLICY IF EXISTS "Gerentes podem gerenciar TEF config" ON tef_config;
DROP POLICY IF EXISTS "Todos podem ver produtos" ON produtos;
DROP POLICY IF EXISTS "Todos podem gerenciar produtos" ON produtos;
DROP POLICY IF EXISTS "Todos podem ver formas de pagamento" ON formas_pagamento;
DROP POLICY IF EXISTS "Gerentes podem gerenciar formas pagamento" ON formas_pagamento;
DROP POLICY IF EXISTS "Todos podem ver vendas" ON vendas;
DROP POLICY IF EXISTS "Todos podem criar vendas" ON vendas;
DROP POLICY IF EXISTS "Todos podem ver itens vendas" ON vendas_itens;
DROP POLICY IF EXISTS "Todos podem criar itens vendas" ON vendas_itens;
DROP POLICY IF EXISTS "Todos podem ver pagamentos vendas" ON vendas_pagamentos;
DROP POLICY IF EXISTS "Todos podem criar pagamentos vendas" ON vendas_pagamentos;
DROP POLICY IF EXISTS "Todos podem ver caixas" ON caixas;
DROP POLICY IF EXISTS "Todos podem gerenciar caixas" ON caixas;
DROP POLICY IF EXISTS "Todos podem ver sangrias" ON sangrias;
DROP POLICY IF EXISTS "Todos podem criar sangrias" ON sangrias;
DROP POLICY IF EXISTS "Todos podem ver fechamentos" ON fechamentos_caixa;
DROP POLICY IF EXISTS "Todos podem criar fechamentos" ON fechamentos_caixa;
DROP POLICY IF EXISTS "Todos podem ver ocorrencias" ON ocorrencias;
DROP POLICY IF EXISTS "Todos podem criar ocorrencias" ON ocorrencias;
DROP POLICY IF EXISTS "Todos podem ver despesas" ON despesas;
DROP POLICY IF EXISTS "Gerentes podem gerenciar despesas" ON despesas;
DROP POLICY IF EXISTS "Todos podem ver tesouraria" ON tesouraria;
DROP POLICY IF EXISTS "Todos podem gerenciar tesouraria" ON tesouraria;
DROP POLICY IF EXISTS "Todos podem ver NFCe" ON nfce;
DROP POLICY IF EXISTS "Todos podem criar NFCe" ON nfce;
DROP POLICY IF EXISTS "Usuário pode ver próprio operador" ON operadores;
DROP POLICY IF EXISTS "Gerentes podem ver todos operadores" ON operadores;
DROP POLICY IF EXISTS "Gerentes podem atualizar operadores" ON operadores;

-- 3. REABILITAR RLS E CRIAR POLÍTICAS SIMPLES
-- ==================================================================

-- Habilitar RLS
ALTER TABLE empresa ENABLE ROW LEVEL SECURITY;
ALTER TABLE impressoras ENABLE ROW LEVEL SECURITY;
ALTER TABLE tef_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE cfop ENABLE ROW LEVEL SECURITY;
ALTER TABLE cst_icms ENABLE ROW LEVEL SECURITY;
ALTER TABLE cst_pis_cofins ENABLE ROW LEVEL SECURITY;
ALTER TABLE ncm ENABLE ROW LEVEL SECURITY;
ALTER TABLE operadores ENABLE ROW LEVEL SECURITY;
ALTER TABLE formas_pagamento ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendas ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendas_itens ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendas_pagamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE caixas ENABLE ROW LEVEL SECURITY;
ALTER TABLE sangrias ENABLE ROW LEVEL SECURITY;
ALTER TABLE fechamentos_caixa ENABLE ROW LEVEL SECURITY;
ALTER TABLE ocorrencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE despesas ENABLE ROW LEVEL SECURITY;
ALTER TABLE tesouraria ENABLE ROW LEVEL SECURITY;
ALTER TABLE nfce ENABLE ROW LEVEL SECURITY;

-- Criar políticas simples (usuários autenticados têm acesso total)
CREATE POLICY "Acesso autenticado" ON empresa FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON impressoras FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON tef_config FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON produtos FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON cfop FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON cst_icms FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON cst_pis_cofins FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON ncm FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON operadores FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON formas_pagamento FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON vendas FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON vendas_itens FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON vendas_pagamentos FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON caixas FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON sangrias FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON fechamentos_caixa FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON ocorrencias FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON despesas FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON tesouraria FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Acesso autenticado" ON nfce FOR ALL USING (auth.uid() IS NOT NULL);

-- 4. INSERIR DADOS INICIAIS SE NÃO EXISTIREM
-- ==================================================================

-- Inserir empresa padrão se não existir
INSERT INTO empresa (
    razao_social, 
    nome_fantasia, 
    cnpj, 
    inscricao_estadual,
    logradouro,
    numero,
    bairro,
    cidade,
    uf,
    cep,
    telefone,
    email,
    ambiente_nfce,
    serie_nfce,
    numero_ultimo_nfce
) 
SELECT 
    'EMPRESA MODELO LTDA',
    'Supermercado Modelo',
    '00000000000191',
    '000000000',
    'Rua Principal',
    '100',
    'Centro',
    'São Paulo',
    'SP',
    '01000000',
    '1140001234',
    'contato@empresamodelo.com.br',
    'homologacao',
    1,
    0
WHERE NOT EXISTS (SELECT 1 FROM empresa LIMIT 1);

-- Inserir impressora padrão se não existir
INSERT INTO impressoras (
    empresa_id,
    nome,
    tipo,
    marca,
    modelo,
    tipo_conexao,
    largura_papel,
    colunas,
    ativa,
    padrao
)
SELECT 
    (SELECT id FROM empresa LIMIT 1),
    'Impressora Fiscal Principal',
    'cupom_fiscal',
    'Epson',
    'TM-T20',
    'usb',
    80,
    48,
    true,
    true
WHERE NOT EXISTS (SELECT 1 FROM impressoras LIMIT 1);

-- Inserir TEF padrão se não existir
INSERT INTO tef_config (
    empresa_id,
    forma_pagamento_id,
    nome,
    administradora,
    tipo_integracao,
    ativo
)
SELECT 
    (SELECT id FROM empresa LIMIT 1),
    (SELECT id FROM formas_pagamento WHERE nome ILIKE '%cartão%débito%' LIMIT 1),
    'TEF Padrão',
    'Cielo',
    'sitef',
    true
WHERE NOT EXISTS (SELECT 1 FROM tef_config LIMIT 1);

-- Fim do script
