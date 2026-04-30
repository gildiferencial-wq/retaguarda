-- Script 008: Estrutura completa para NFe (Nota Fiscal Eletronica) e Tabelas Flutuantes
-- Data: 2026-04-22

-- =====================================================
-- 1. TABELA: Configuracoes NFe por Filial
-- =====================================================
CREATE TABLE IF NOT EXISTS nfe_config_filial (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    empresa_id uuid REFERENCES empresas(id) ON DELETE CASCADE,
    filial_id uuid REFERENCES filiais(id) ON DELETE CASCADE,
    
    -- Numeracao
    serie_nfe integer DEFAULT 1,
    numero_nfe_atual integer DEFAULT 0,
    
    -- Ambiente
    ambiente_nfe varchar(1) DEFAULT '2', -- 1=Producao, 2=Homologacao
    
    -- URLs SEFAZ
    url_autorizacao text,
    url_retorno text,
    url_cancelamento text,
    url_inutilizacao text,
    url_consulta text,
    
    -- Logo para DANFE
    logo_danfe_base64 text,
    logo_danfe_url text,
    
    -- Observacoes padrao
    observacoes_padrao text,
    informacoes_adicionais text,
    
    -- CNAB Boletos
    cnab_tipo varchar(10), -- '240' ou '400'
    cnab_layout varchar(50),
    
    -- Contabilidade
    enviar_xml_contabilidade boolean DEFAULT true,
    email_contabilidade varchar(255),
    
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    
    UNIQUE(empresa_id, filial_id)
);

-- =====================================================
-- 2. TABELA: Itens da Nota Fiscal
-- =====================================================
CREATE TABLE IF NOT EXISTS notas_fiscais_itens (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    nota_fiscal_id bigint REFERENCES notas_fiscais(id) ON DELETE CASCADE,
    
    -- Produto
    produto_id uuid REFERENCES produtos(id),
    codigo_produto varchar(60),
    descricao text,
    ncm varchar(8),
    cest varchar(7),
    
    -- Quantidade e Valores
    quantidade numeric(15,4) DEFAULT 1,
    unidade varchar(6) DEFAULT 'UN',
    valor_unitario numeric(15,4) DEFAULT 0,
    valor_total numeric(15,2) DEFAULT 0,
    valor_desconto numeric(15,2) DEFAULT 0,
    valor_frete numeric(15,2) DEFAULT 0,
    valor_seguro numeric(15,2) DEFAULT 0,
    valor_outros numeric(15,2) DEFAULT 0,
    
    -- ICMS
    cfop varchar(4),
    cst varchar(3), -- CST ou CSOSN
    origem varchar(1) DEFAULT '0',
    aliquota_icms numeric(5,2) DEFAULT 0,
    valor_icms numeric(15,2) DEFAULT 0,
    base_icms numeric(15,2) DEFAULT 0,
    
    -- IPI
    aliquota_ipi numeric(5,2) DEFAULT 0,
    valor_ipi numeric(15,2) DEFAULT 0,
    cst_ipi varchar(2),
    
    -- PIS
    aliquota_pis numeric(5,2) DEFAULT 0,
    valor_pis numeric(15,2) DEFAULT 0,
    cst_pis varchar(2),
    
    -- COFINS
    aliquota_cofins numeric(5,2) DEFAULT 0,
    valor_cofins numeric(15,2) DEFAULT 0,
    cst_cofins varchar(2),
    
    -- ST
    aliquota_icms_st numeric(5,2) DEFAULT 0,
    valor_icms_st numeric(15,2) DEFAULT 0,
    base_icms_st numeric(15,2) DEFAULT 0,
    mva_st numeric(5,2) DEFAULT 0,
    
    -- Informacoes adicionais
    informacoes_item text,
    numero_pedido varchar(15),
    item_pedido integer,
    
    created_at timestamptz DEFAULT now()
);

-- =====================================================
-- 3. TABELA: Parcelas/Duplicatas da NF
-- =====================================================
CREATE TABLE IF NOT EXISTS notas_fiscais_parcelas (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    nota_fiscal_id bigint REFERENCES notas_fiscais(id) ON DELETE CASCADE,
    
    numero_parcela integer,
    data_vencimento date,
    valor numeric(15,2),
    forma_pagamento varchar(50),
    
    -- Boleto
    nosso_numero varchar(20),
    linha_digitavel varchar(60),
    codigo_barras varchar(44),
    boleto_gerado boolean DEFAULT false,
    boleto_pdf_url text,
    
    -- Baixa
    data_pagamento date,
    valor_pago numeric(15,2),
    
    created_at timestamptz DEFAULT now()
);

-- =====================================================
-- 4. TABELA: Eventos da NF (Cancelamento, Carta Correcao, etc)
-- =====================================================
CREATE TABLE IF NOT EXISTS notas_fiscais_eventos (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    nota_fiscal_id bigint REFERENCES notas_fiscais(id) ON DELETE CASCADE,
    
    tipo_evento varchar(20), -- 'CANCELAMENTO', 'CARTA_CORRECAO', 'MANIFESTACAO'
    sequencia integer DEFAULT 1,
    data_evento timestamptz DEFAULT now(),
    
    -- Dados do evento
    protocolo varchar(20),
    justificativa text,
    correcao text, -- Para carta de correcao
    
    -- XML
    xml_evento text,
    xml_retorno text,
    
    -- Status
    status varchar(20), -- 'ENVIADO', 'AUTORIZADO', 'REJEITADO'
    codigo_status varchar(10),
    motivo_status text,
    
    usuario_id uuid,
    created_at timestamptz DEFAULT now()
);

-- =====================================================
-- 5. TABELA: GNRE (Guia Nacional de Recolhimento)
-- =====================================================
CREATE TABLE IF NOT EXISTS gnre (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    nota_fiscal_id bigint REFERENCES notas_fiscais(id),
    empresa_id uuid REFERENCES empresas(id),
    
    -- UF
    uf_favorecida varchar(2),
    codigo_receita varchar(10),
    
    -- Valores
    valor_principal numeric(15,2),
    valor_juros numeric(15,2) DEFAULT 0,
    valor_multa numeric(15,2) DEFAULT 0,
    valor_total numeric(15,2),
    
    -- Datas
    data_vencimento date,
    data_pagamento date,
    mes_ano_referencia varchar(7), -- MM/YYYY
    
    -- Codigo de barras
    codigo_barras varchar(55),
    linha_digitavel varchar(60),
    
    -- Status
    status varchar(20) DEFAULT 'PENDENTE', -- PENDENTE, PAGO, CANCELADO
    
    -- Arquivo
    pdf_url text,
    
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

-- =====================================================
-- 6. TABELA: Inutilizacao de Numeracao
-- =====================================================
CREATE TABLE IF NOT EXISTS nfe_inutilizacao (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    empresa_id uuid REFERENCES empresas(id),
    filial_id uuid REFERENCES filiais(id),
    
    ano integer,
    serie integer,
    numero_inicial integer,
    numero_final integer,
    justificativa text,
    
    -- Protocolo
    protocolo varchar(20),
    data_inutilizacao timestamptz,
    
    -- XML
    xml_envio text,
    xml_retorno text,
    
    -- Status
    status varchar(20) DEFAULT 'PENDENTE',
    codigo_status varchar(10),
    motivo text,
    
    usuario_id uuid,
    created_at timestamptz DEFAULT now()
);

-- =====================================================
-- 7. TABELA: Tabelas Flutuantes (Precos por Letra)
-- =====================================================
CREATE TABLE IF NOT EXISTS tabelas_flutuantes (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    empresa_id uuid REFERENCES empresas(id),
    filial_id uuid REFERENCES filiais(id),
    
    letra varchar(1) NOT NULL, -- A, B, C, D, etc
    nome varchar(100),
    percentual_acrescimo numeric(5,2) DEFAULT 0,
    percentual_credito_vendedor numeric(5,2) DEFAULT 0, -- % que gera credito pro vendedor
    
    ativa boolean DEFAULT true,
    ordem integer DEFAULT 0,
    
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now(),
    
    UNIQUE(empresa_id, filial_id, letra)
);

-- =====================================================
-- 8. TABELA: Saldo de Credito dos Vendedores
-- =====================================================
CREATE TABLE IF NOT EXISTS vendedores_saldo_credito (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    empresa_id uuid REFERENCES empresas(id),
    vendedor_id bigint REFERENCES representantes(id),
    cliente_id bigint REFERENCES clientes(id),
    
    saldo_disponivel numeric(15,2) DEFAULT 0,
    saldo_bloqueado numeric(15,2) DEFAULT 0, -- Credito de notas nao faturadas
    total_acumulado numeric(15,2) DEFAULT 0,
    total_utilizado numeric(15,2) DEFAULT 0,
    
    ultima_atualizacao timestamptz DEFAULT now(),
    created_at timestamptz DEFAULT now(),
    
    UNIQUE(vendedor_id, cliente_id)
);

-- =====================================================
-- 9. TABELA: Movimentacao de Credito dos Vendedores
-- =====================================================
CREATE TABLE IF NOT EXISTS vendedores_credito_movimentos (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    vendedor_id bigint REFERENCES representantes(id),
    cliente_id bigint REFERENCES clientes(id),
    empresa_id uuid REFERENCES empresas(id),
    
    tipo varchar(20), -- 'CREDITO', 'DEBITO', 'LIBERACAO'
    valor numeric(15,2),
    saldo_anterior numeric(15,2),
    saldo_posterior numeric(15,2),
    
    -- Origem
    nota_fiscal_id bigint REFERENCES notas_fiscais(id),
    pedido_id bigint,
    tabela_usada varchar(1), -- Letra da tabela
    tabela_cliente varchar(1), -- Tabela padrao do cliente
    
    descricao text,
    observacao text,
    
    created_at timestamptz DEFAULT now()
);

-- =====================================================
-- 10. Adicionar campos na tabela de clientes
-- =====================================================
ALTER TABLE clientes 
ADD COLUMN IF NOT EXISTS tabela_flutuante_padrao varchar(1) DEFAULT 'A',
ADD COLUMN IF NOT EXISTS saldo_credito_disponivel numeric(15,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS saldo_credito_bloqueado numeric(15,2) DEFAULT 0;

-- =====================================================
-- 11. Adicionar campos na tabela de representantes
-- =====================================================
ALTER TABLE representantes
ADD COLUMN IF NOT EXISTS saldo_credito_total numeric(15,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS saldo_credito_disponivel numeric(15,2) DEFAULT 0;

-- =====================================================
-- 12. Adicionar campos na tabela de notas fiscais
-- =====================================================
ALTER TABLE notas_fiscais
ADD COLUMN IF NOT EXISTS filial_id uuid REFERENCES filiais(id),
ADD COLUMN IF NOT EXISTS transportadora_id bigint REFERENCES transportadoras(id),
ADD COLUMN IF NOT EXISTS natureza_operacao varchar(60) DEFAULT 'VENDA DE MERCADORIAS',
ADD COLUMN IF NOT EXISTS tipo_documento integer DEFAULT 1, -- 0=Entrada, 1=Saida
ADD COLUMN IF NOT EXISTS finalidade integer DEFAULT 1, -- 1=Normal, 2=Complementar, 3=Ajuste, 4=Devolucao
ADD COLUMN IF NOT EXISTS indicador_presenca integer DEFAULT 9, -- 9=Nao se aplica (NF-e)
ADD COLUMN IF NOT EXISTS forma_pagamento varchar(2) DEFAULT '0', -- 0=A vista, 1=A prazo, 2=Outros

-- Totais
ADD COLUMN IF NOT EXISTS valor_produtos numeric(15,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS valor_frete numeric(15,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS valor_seguro numeric(15,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS valor_desconto numeric(15,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS valor_outros numeric(15,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS valor_icms numeric(15,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS valor_ipi numeric(15,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS valor_pis numeric(15,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS valor_cofins numeric(15,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS valor_icms_st numeric(15,2) DEFAULT 0,

-- Transporte
ADD COLUMN IF NOT EXISTS modalidade_frete integer DEFAULT 9, -- 9=Sem frete
ADD COLUMN IF NOT EXISTS veiculo_placa varchar(7),
ADD COLUMN IF NOT EXISTS veiculo_uf varchar(2),
ADD COLUMN IF NOT EXISTS volumes integer,
ADD COLUMN IF NOT EXISTS peso_bruto numeric(15,3),
ADD COLUMN IF NOT EXISTS peso_liquido numeric(15,3),

-- Tabela flutuante
ADD COLUMN IF NOT EXISTS tabela_flutuante varchar(1),
ADD COLUMN IF NOT EXISTS valor_credito_gerado numeric(15,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS credito_liberado boolean DEFAULT false,

-- Informacoes adicionais
ADD COLUMN IF NOT EXISTS informacoes_adicionais_fisco text,
ADD COLUMN IF NOT EXISTS informacoes_adicionais_contribuinte text,

-- Carta de correcao
ADD COLUMN IF NOT EXISTS tem_carta_correcao boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS ultima_carta_correcao text;

-- =====================================================
-- 13. Indices para performance
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_nf_itens_nota ON notas_fiscais_itens(nota_fiscal_id);
CREATE INDEX IF NOT EXISTS idx_nf_parcelas_nota ON notas_fiscais_parcelas(nota_fiscal_id);
CREATE INDEX IF NOT EXISTS idx_nf_eventos_nota ON notas_fiscais_eventos(nota_fiscal_id);
CREATE INDEX IF NOT EXISTS idx_gnre_nota ON gnre(nota_fiscal_id);
CREATE INDEX IF NOT EXISTS idx_vendedores_credito_vendedor ON vendedores_saldo_credito(vendedor_id);
CREATE INDEX IF NOT EXISTS idx_vendedores_credito_cliente ON vendedores_saldo_credito(cliente_id);
CREATE INDEX IF NOT EXISTS idx_credito_mov_vendedor ON vendedores_credito_movimentos(vendedor_id);
CREATE INDEX IF NOT EXISTS idx_tabelas_flutuantes_empresa ON tabelas_flutuantes(empresa_id, filial_id);

-- =====================================================
-- 14. RLS Policies
-- =====================================================
ALTER TABLE nfe_config_filial ENABLE ROW LEVEL SECURITY;
ALTER TABLE notas_fiscais_itens ENABLE ROW LEVEL SECURITY;
ALTER TABLE notas_fiscais_parcelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE notas_fiscais_eventos ENABLE ROW LEVEL SECURITY;
ALTER TABLE gnre ENABLE ROW LEVEL SECURITY;
ALTER TABLE nfe_inutilizacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE tabelas_flutuantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendedores_saldo_credito ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendedores_credito_movimentos ENABLE ROW LEVEL SECURITY;

-- Policies genéricas de acesso total
CREATE POLICY "Acesso nfe_config_filial" ON nfe_config_filial FOR ALL USING (true);
CREATE POLICY "Acesso notas_fiscais_itens" ON notas_fiscais_itens FOR ALL USING (true);
CREATE POLICY "Acesso notas_fiscais_parcelas" ON notas_fiscais_parcelas FOR ALL USING (true);
CREATE POLICY "Acesso notas_fiscais_eventos" ON notas_fiscais_eventos FOR ALL USING (true);
CREATE POLICY "Acesso gnre" ON gnre FOR ALL USING (true);
CREATE POLICY "Acesso nfe_inutilizacao" ON nfe_inutilizacao FOR ALL USING (true);
CREATE POLICY "Acesso tabelas_flutuantes" ON tabelas_flutuantes FOR ALL USING (true);
CREATE POLICY "Acesso vendedores_saldo_credito" ON vendedores_saldo_credito FOR ALL USING (true);
CREATE POLICY "Acesso vendedores_credito_movimentos" ON vendedores_credito_movimentos FOR ALL USING (true);

-- =====================================================
-- 15. Inserir tabelas flutuantes padrao
-- =====================================================
-- Isso sera feito via aplicacao quando o usuario configurar
