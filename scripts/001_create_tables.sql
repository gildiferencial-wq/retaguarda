-- =====================================================
-- PDV SUPERMARKET - DATABASE SCHEMA
-- Estrutura completa para sistema de ponto de venda
-- =====================================================

-- Habilitar extensões necessárias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- TABELA: EMPRESAS
-- Cadastro das empresas/filiais
-- =====================================================
CREATE TABLE IF NOT EXISTS empresas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  razao_social VARCHAR(255) NOT NULL,
  nome_fantasia VARCHAR(255),
  cnpj VARCHAR(18) UNIQUE NOT NULL,
  inscricao_estadual VARCHAR(20),
  inscricao_municipal VARCHAR(20),
  
  -- Endereço
  cep VARCHAR(10),
  logradouro VARCHAR(255),
  numero VARCHAR(20),
  complemento VARCHAR(100),
  bairro VARCHAR(100),
  cidade VARCHAR(100),
  uf VARCHAR(2),
  
  -- Contatos
  telefone VARCHAR(20),
  email VARCHAR(255),
  
  -- Configurações fiscais
  regime_tributario VARCHAR(50), -- SIMPLES_NACIONAL, LUCRO_PRESUMIDO, LUCRO_REAL
  crt VARCHAR(1), -- 1=Simples Nacional, 2=Simples Nacional excesso, 3=Regime Normal
  
  -- Horário de funcionamento
  horario_abertura TIME,
  horario_fechamento TIME,
  
  -- Configurações de ambiente fiscal
  ambiente_nfce VARCHAR(20) DEFAULT 'HOMOLOGACAO', -- HOMOLOGACAO ou PRODUCAO
  serie_nfce INTEGER DEFAULT 1,
  numero_nfce_atual INTEGER DEFAULT 0,
  
  -- Certificado digital
  certificado_digital TEXT, -- Caminho ou conteúdo do certificado A1
  senha_certificado TEXT, -- Senha criptografada
  validade_certificado DATE,
  
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- TABELA: OPERADORES
-- Usuários que operam o PDV
-- =====================================================
CREATE TABLE IF NOT EXISTS operadores (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  empresa_id UUID REFERENCES empresas(id) ON DELETE CASCADE,
  codigo VARCHAR(20) UNIQUE NOT NULL,
  nome VARCHAR(255) NOT NULL,
  cpf VARCHAR(14),
  
  -- Permissões
  nivel_acesso VARCHAR(50) NOT NULL, -- GERENTE, SUPERVISOR, OPERADOR
  perm_abertura_caixa BOOLEAN DEFAULT false,
  perm_fechamento_caixa BOOLEAN DEFAULT false,
  perm_sangria BOOLEAN DEFAULT false,
  perm_cancelamento_item BOOLEAN DEFAULT false,
  perm_cancelamento_cupom BOOLEAN DEFAULT false,
  perm_desconto BOOLEAN DEFAULT false,
  perm_consulta_preco BOOLEAN DEFAULT false,
  perm_edicao_cadastros BOOLEAN DEFAULT false,
  perm_relatorios BOOLEAN DEFAULT false,
  
  -- Senha do PDV (diferente da senha de login)
  senha_pdv VARCHAR(100), -- Hash da senha numérica para uso no PDV
  
  -- Conta corrente para diferenças de caixa
  saldo_diferencas DECIMAL(15,2) DEFAULT 0,
  
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- TABELA: CFOP - Código Fiscal de Operações
-- =====================================================
CREATE TABLE IF NOT EXISTS cfop (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  codigo VARCHAR(10) UNIQUE NOT NULL,
  descricao TEXT NOT NULL,
  tipo VARCHAR(20) NOT NULL, -- ENTRADA, SAIDA
  aplicacao TEXT,
  ativo BOOLEAN DEFAULT true
);

-- =====================================================
-- TABELA: CST - Código de Situação Tributária
-- =====================================================
CREATE TABLE IF NOT EXISTS cst_icms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  codigo VARCHAR(5) UNIQUE NOT NULL,
  descricao TEXT NOT NULL,
  ativo BOOLEAN DEFAULT true
);

CREATE TABLE IF NOT EXISTS cst_pis_cofins (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  codigo VARCHAR(5) UNIQUE NOT NULL,
  descricao TEXT NOT NULL,
  tipo VARCHAR(20) NOT NULL, -- PIS ou COFINS
  ativo BOOLEAN DEFAULT true
);

-- =====================================================
-- TABELA: NCM - Nomenclatura Comum do Mercosul
-- =====================================================
CREATE TABLE IF NOT EXISTS ncm (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  codigo VARCHAR(10) UNIQUE NOT NULL,
  descricao TEXT NOT NULL,
  ativo BOOLEAN DEFAULT true
);

-- =====================================================
-- TABELA: PRODUTOS
-- Cadastro de produtos
-- =====================================================
CREATE TABLE IF NOT EXISTS produtos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id UUID REFERENCES empresas(id) ON DELETE CASCADE,
  
  -- Identificação
  codigo VARCHAR(50) UNIQUE NOT NULL,
  codigo_barras VARCHAR(50),
  descricao VARCHAR(255) NOT NULL,
  descricao_resumida VARCHAR(50),
  unidade VARCHAR(10) NOT NULL, -- UN, KG, LT, CX, etc
  
  -- Valores
  preco_venda DECIMAL(15,2) NOT NULL,
  preco_custo DECIMAL(15,2),
  margem_lucro DECIMAL(5,2),
  
  -- Estoque
  estoque_atual DECIMAL(15,3) DEFAULT 0,
  estoque_minimo DECIMAL(15,3) DEFAULT 0,
  
  -- Fiscal
  ncm_id UUID REFERENCES ncm(id),
  cfop_id UUID REFERENCES cfop(id),
  cst_icms_id UUID REFERENCES cst_icms(id),
  cst_pis_id UUID REFERENCES cst_pis_cofins(id),
  cst_cofins_id UUID REFERENCES cst_pis_cofins(id),
  
  -- Alíquotas
  aliquota_icms DECIMAL(5,2) DEFAULT 0,
  aliquota_pis DECIMAL(5,2) DEFAULT 0,
  aliquota_cofins DECIMAL(5,2) DEFAULT 0,
  aliquota_ipi DECIMAL(5,2) DEFAULT 0,
  
  -- CEST - Código Especificador da Substituição Tributária
  cest VARCHAR(10),
  
  -- Informações adicionais
  origem_mercadoria VARCHAR(1) DEFAULT '0', -- 0=Nacional, 1=Estrangeira, etc
  
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- TABELA: FORMAS DE PAGAMENTO
-- =====================================================
CREATE TABLE IF NOT EXISTS formas_pagamento (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id UUID REFERENCES empresas(id) ON DELETE CASCADE,
  codigo VARCHAR(20) NOT NULL,
  descricao VARCHAR(100) NOT NULL,
  tipo VARCHAR(50) NOT NULL, -- DINHEIRO, CARTAO_CREDITO, CARTAO_DEBITO, PIX, BOLETO, VALE, etc
  
  -- TEF - Transferência Eletrônica de Fundos
  usa_tef BOOLEAN DEFAULT false,
  tef_tipo VARCHAR(50), -- SITEF, PAYGO, etc
  tef_codigo_loja VARCHAR(50),
  tef_codigo_terminal VARCHAR(50),
  
  -- Configurações
  permite_troco BOOLEAN DEFAULT false,
  gera_conta_receber BOOLEAN DEFAULT false,
  dias_prazo INTEGER DEFAULT 0,
  taxa_operacional DECIMAL(5,2) DEFAULT 0,
  
  -- Integração contábil
  conta_contabil VARCHAR(50),
  
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- TABELA: CAIXAS (Terminais PDV)
-- =====================================================
CREATE TABLE IF NOT EXISTS caixas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id UUID REFERENCES empresas(id) ON DELETE CASCADE,
  numero INTEGER NOT NULL,
  descricao VARCHAR(100),
  
  -- Configuração impressora fiscal
  impressora_modelo VARCHAR(100),
  impressora_porta VARCHAR(100), -- COM1, USB, IP, etc
  impressora_velocidade INTEGER,
  
  -- Estado atual
  status VARCHAR(20) DEFAULT 'FECHADO', -- FECHADO, ABERTO, BLOQUEADO
  operador_atual_id UUID REFERENCES operadores(id),
  data_abertura TIMESTAMP,
  valor_abertura DECIMAL(15,2),
  
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  UNIQUE(empresa_id, numero)
);

-- =====================================================
-- TABELA: MOVIMENTOS DE CAIXA
-- Aberturas e fechamentos
-- =====================================================
CREATE TABLE IF NOT EXISTS movimentos_caixa (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  caixa_id UUID REFERENCES caixas(id) ON DELETE CASCADE,
  operador_id UUID REFERENCES operadores(id),
  
  tipo VARCHAR(20) NOT NULL, -- ABERTURA, FECHAMENTO
  
  data_movimento TIMESTAMP DEFAULT NOW(),
  valor_inicial DECIMAL(15,2), -- Valor de abertura
  valor_vendas DECIMAL(15,2), -- Total de vendas
  valor_sangrias DECIMAL(15,2), -- Total de sangrias
  valor_final_sistema DECIMAL(15,2), -- Valor que deveria ter
  valor_final_informado DECIMAL(15,2), -- Valor realmente contado
  valor_diferenca DECIMAL(15,2), -- Diferença encontrada
  
  observacoes TEXT,
  
  created_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- TABELA: SANGRIAS
-- Retiradas de dinheiro do caixa
-- =====================================================
CREATE TABLE IF NOT EXISTS sangrias (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  caixa_id UUID REFERENCES caixas(id) ON DELETE CASCADE,
  operador_id UUID REFERENCES operadores(id),
  movimento_caixa_id UUID REFERENCES movimentos_caixa(id),
  
  valor DECIMAL(15,2) NOT NULL,
  data_sangria TIMESTAMP DEFAULT NOW(),
  motivo TEXT,
  
  -- Destino
  destino VARCHAR(50) DEFAULT 'TESOURARIA', -- TESOURARIA, BANCO, etc
  
  created_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- TABELA: VENDAS (Cupons)
-- =====================================================
CREATE TABLE IF NOT EXISTS vendas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id UUID REFERENCES empresas(id) ON DELETE CASCADE,
  caixa_id UUID REFERENCES caixas(id),
  operador_id UUID REFERENCES operadores(id),
  movimento_caixa_id UUID REFERENCES movimentos_caixa(id),
  
  -- Identificação
  numero_cupom VARCHAR(50),
  data_venda TIMESTAMP DEFAULT NOW(),
  
  -- Valores
  valor_subtotal DECIMAL(15,2) NOT NULL,
  valor_desconto DECIMAL(15,2) DEFAULT 0,
  valor_acrescimo DECIMAL(15,2) DEFAULT 0,
  valor_total DECIMAL(15,2) NOT NULL,
  
  -- Status
  status VARCHAR(20) DEFAULT 'ABERTO', -- ABERTO, FINALIZADO, CANCELADO
  data_finalizacao TIMESTAMP,
  data_cancelamento TIMESTAMP,
  motivo_cancelamento TEXT,
  
  -- NFCe
  nfce_numero INTEGER,
  nfce_serie INTEGER,
  nfce_chave_acesso VARCHAR(44),
  nfce_protocolo VARCHAR(50),
  nfce_data_autorizacao TIMESTAMP,
  nfce_xml TEXT,
  nfce_status VARCHAR(50), -- PENDENTE, AUTORIZADA, REJEITADA, CANCELADA
  
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- TABELA: ITENS DE VENDA
-- =====================================================
CREATE TABLE IF NOT EXISTS vendas_itens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venda_id UUID REFERENCES vendas(id) ON DELETE CASCADE,
  produto_id UUID REFERENCES produtos(id),
  
  sequencia INTEGER NOT NULL,
  
  -- Produto (salvar dados no momento da venda)
  codigo_produto VARCHAR(50),
  descricao_produto VARCHAR(255),
  
  -- Quantidades e valores
  quantidade DECIMAL(15,3) NOT NULL,
  preco_unitario DECIMAL(15,2) NOT NULL,
  preco_total DECIMAL(15,2) NOT NULL,
  desconto DECIMAL(15,2) DEFAULT 0,
  acrescimo DECIMAL(15,2) DEFAULT 0,
  preco_final DECIMAL(15,2) NOT NULL,
  
  -- Fiscal
  cfop VARCHAR(10),
  cst_icms VARCHAR(5),
  aliquota_icms DECIMAL(5,2),
  valor_icms DECIMAL(15,2),
  
  cst_pis VARCHAR(5),
  aliquota_pis DECIMAL(5,2),
  valor_pis DECIMAL(15,2),
  
  cst_cofins VARCHAR(5),
  aliquota_cofins DECIMAL(5,2),
  valor_cofins DECIMAL(15,2),
  
  aliquota_ipi DECIMAL(5,2),
  valor_ipi DECIMAL(15,2),
  
  -- Cancelamento de item
  cancelado BOOLEAN DEFAULT false,
  data_cancelamento TIMESTAMP,
  operador_cancelamento_id UUID REFERENCES operadores(id),
  motivo_cancelamento TEXT,
  
  created_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- TABELA: PAGAMENTOS DA VENDA
-- =====================================================
CREATE TABLE IF NOT EXISTS vendas_pagamentos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  venda_id UUID REFERENCES vendas(id) ON DELETE CASCADE,
  forma_pagamento_id UUID REFERENCES formas_pagamento(id),
  
  valor DECIMAL(15,2) NOT NULL,
  
  -- TEF
  tef_nsu VARCHAR(50),
  tef_autorizacao VARCHAR(50),
  tef_bandeira VARCHAR(50),
  
  -- Troco
  troco DECIMAL(15,2) DEFAULT 0,
  
  created_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- TABELA: OCORRÊNCIAS
-- Registro de eventos importantes
-- =====================================================
CREATE TABLE IF NOT EXISTS ocorrencias (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id UUID REFERENCES empresas(id) ON DELETE CASCADE,
  caixa_id UUID REFERENCES caixas(id),
  operador_id UUID REFERENCES operadores(id),
  venda_id UUID REFERENCES vendas(id),
  
  tipo VARCHAR(50) NOT NULL, -- DIFERENCA_CAIXA, CANCELAMENTO_CUPOM, CANCELAMENTO_ITEM, DESCONTO_EXCESSIVO, etc
  descricao TEXT NOT NULL,
  
  -- Valores relacionados
  valor_envolvido DECIMAL(15,2),
  
  data_ocorrencia TIMESTAMP DEFAULT NOW(),
  
  created_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- TABELA: DIFERENÇAS DE CAIXA POR OPERADOR
-- =====================================================
CREATE TABLE IF NOT EXISTS operadores_diferencas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  operador_id UUID REFERENCES operadores(id) ON DELETE CASCADE,
  movimento_caixa_id UUID REFERENCES movimentos_caixa(id),
  
  valor DECIMAL(15,2) NOT NULL,
  tipo VARCHAR(20) NOT NULL, -- SOBRA ou FALTA
  data_diferenca TIMESTAMP DEFAULT NOW(),
  observacoes TEXT,
  
  created_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- TABELA: DESPESAS
-- =====================================================
CREATE TABLE IF NOT EXISTS despesas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id UUID REFERENCES empresas(id) ON DELETE CASCADE,
  operador_id UUID REFERENCES operadores(id),
  
  descricao VARCHAR(255) NOT NULL,
  valor DECIMAL(15,2) NOT NULL,
  data_despesa DATE NOT NULL,
  data_vencimento DATE,
  data_pagamento DATE,
  
  -- Classificação
  categoria VARCHAR(100),
  conta_contabil VARCHAR(50), -- Sugestão do sistema
  
  -- Documento
  numero_documento VARCHAR(50),
  fornecedor VARCHAR(255),
  
  status VARCHAR(20) DEFAULT 'PENDENTE', -- PENDENTE, PAGA, CANCELADA
  
  observacoes TEXT,
  
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- TABELA: TESOURARIA
-- Controle de caixa geral (destino das sangrias)
-- =====================================================
CREATE TABLE IF NOT EXISTS tesouraria (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id UUID REFERENCES empresas(id) ON DELETE CASCADE,
  
  tipo VARCHAR(50) NOT NULL, -- ENTRADA, SAIDA
  origem VARCHAR(50), -- SANGRIA, DEPOSITO, DESPESA, etc
  descricao TEXT,
  valor DECIMAL(15,2) NOT NULL,
  
  sangria_id UUID REFERENCES sangrias(id),
  despesa_id UUID REFERENCES despesas(id),
  
  data_movimento TIMESTAMP DEFAULT NOW(),
  
  created_at TIMESTAMP DEFAULT NOW()
);

-- =====================================================
-- ÍNDICES PARA PERFORMANCE
-- =====================================================
CREATE INDEX idx_operadores_empresa ON operadores(empresa_id);
CREATE INDEX idx_operadores_codigo ON operadores(codigo);
CREATE INDEX idx_produtos_empresa ON produtos(empresa_id);
CREATE INDEX idx_produtos_codigo ON produtos(codigo);
CREATE INDEX idx_produtos_codigo_barras ON produtos(codigo_barras);
CREATE INDEX idx_vendas_empresa ON vendas(empresa_id);
CREATE INDEX idx_vendas_data ON vendas(data_venda);
CREATE INDEX idx_vendas_status ON vendas(status);
CREATE INDEX idx_vendas_itens_venda ON vendas_itens(venda_id);
CREATE INDEX idx_vendas_pagamentos_venda ON vendas_pagamentos(venda_id);
CREATE INDEX idx_movimentos_caixa_data ON movimentos_caixa(data_movimento);
CREATE INDEX idx_ocorrencias_data ON ocorrencias(data_ocorrencia);
CREATE INDEX idx_ocorrencias_tipo ON ocorrencias(tipo);
