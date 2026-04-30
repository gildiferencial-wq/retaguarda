-- ============================================
-- SCHEMA COMPLETO DO BANCO DE DADOS - RETAGUARDA
-- Sistema de Gestão Empresarial
-- Gerado em: 20/01/2026
-- Total de Tabelas: 107
-- ============================================

-- Habilitar extensões necessárias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- TABELAS BASE / CONFIGURAÇÕES
-- ============================================

CREATE TABLE IF NOT EXISTS empresas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo character varying(20),
  razao_social character varying(255) NOT NULL,
  nome_fantasia character varying(255),
  cnpj character varying(18) UNIQUE,
  inscricao_estadual character varying(20),
  inscricao_municipal character varying(20),
  endereco character varying(255),
  numero character varying(20),
  complemento character varying(100),
  bairro character varying(100),
  cidade character varying(100),
  uf character varying(2),
  cep character varying(10),
  telefone character varying(20),
  email character varying(255),
  logo_url text,
  certificado_digital text,
  senha_certificado character varying(255),
  ambiente_nfe character varying(20) DEFAULT 'homologacao',
  serie_nfe integer DEFAULT 1,
  numero_nfe integer DEFAULT 1,
  serie_nfce integer DEFAULT 1,
  numero_nfce integer DEFAULT 1,
  csc_id character varying(10),
  csc_token character varying(255),
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS filiais (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid REFERENCES empresas(id) ON DELETE CASCADE,
  codigo character varying,
  nome character varying NOT NULL,
  cnpj character varying(18),
  inscricao_estadual character varying(20),
  cep character varying(10),
  logradouro character varying(200),
  numero character varying(20),
  complemento character varying(100),
  bairro character varying(100),
  cidade character varying(100),
  uf character varying(2),
  telefone character varying(20),
  email character varying(100),
  gerente character varying(100),
  lider_loja character varying(100),
  horario_abertura time,
  horario_fechamento time,
  horario_atendimento text,
  politica_desconto text,
  desconto_maximo numeric DEFAULT 0,
  parcelas_maximas integer DEFAULT 12,
  tabela_preco_id uuid,
  vendas_app boolean DEFAULT true,
  vendas_internas boolean DEFAULT true,
  vendas_pdv boolean DEFAULT true,
  vendas_online boolean DEFAULT false,
  tesouraria boolean DEFAULT true,
  ativa boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS lojas_grupo (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  empresa_id uuid REFERENCES empresas(id) ON DELETE CASCADE,
  codigo integer NOT NULL,
  nome text NOT NULL,
  tabela_preco_id bigint,
  endereco text,
  numero character varying(10),
  complemento text,
  bairro character varying(100),
  cidade character varying(100),
  uf character varying(2),
  cep character varying(10),
  telefone character varying(20),
  email character varying(255),
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS grupos_empresariais (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo integer NOT NULL,
  nome text NOT NULL,
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- ============================================
-- TABELAS DE USUÁRIOS E AUTENTICAÇÃO
-- ============================================

CREATE TABLE IF NOT EXISTS usuarios_sistema (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id uuid REFERENCES empresas(id),
  nome character varying(255) NOT NULL,
  email character varying(255) NOT NULL UNIQUE,
  cpf character varying(14),
  telefone character varying(20),
  senha_hash text NOT NULL,
  senha_deve_ser_alterada boolean DEFAULT true,
  ultima_alteracao_senha timestamp without time zone,
  nivel_acesso character varying(50) NOT NULL,
  modulo_vendas boolean DEFAULT false,
  modulo_caixa boolean DEFAULT false,
  modulo_produtos boolean DEFAULT false,
  modulo_relatorios boolean DEFAULT false,
  modulo_fiscal boolean DEFAULT false,
  modulo_usuarios boolean DEFAULT false,
  modulo_configuracoes boolean DEFAULT false,
  modulo_conexao_remota boolean DEFAULT false,
  perm_criar boolean DEFAULT false,
  perm_editar boolean DEFAULT false,
  perm_excluir boolean DEFAULT false,
  perm_aprovar boolean DEFAULT false,
  perm_cancelar boolean DEFAULT false,
  ultimo_login timestamp without time zone,
  ip_ultimo_login character varying(50),
  token_sessao text,
  sessao_expira_em timestamp without time zone,
  tentativas_login_falhas integer DEFAULT 0,
  bloqueado boolean DEFAULT false,
  data_bloqueio timestamp without time zone,
  motivo_bloqueio text,
  ativo boolean DEFAULT true,
  criado_por uuid,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS system_admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  nome character varying(255),
  email character varying(255),
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS usuarios_log_acessos (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  usuario_id uuid REFERENCES usuarios_sistema(id),
  tipo character varying(50) NOT NULL,
  ip character varying(50),
  user_agent text,
  sucesso boolean DEFAULT true,
  mensagem text,
  data_acesso timestamp without time zone DEFAULT now(),
  created_at timestamp without time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS usuarios_historico_senhas (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  usuario_id uuid REFERENCES usuarios_sistema(id),
  senha_hash_anterior text NOT NULL,
  data_alteracao timestamp without time zone DEFAULT now(),
  ip_alteracao character varying(50),
  created_at timestamp without time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS authorized_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid REFERENCES empresas(id),
  device_id character varying(255) NOT NULL,
  device_name character varying(255),
  authorized_at timestamp with time zone DEFAULT now(),
  authorized_by uuid,
  is_active boolean DEFAULT true,
  last_access timestamp with time zone,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS licencas_clientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid REFERENCES empresas(id),
  chave_licenca character varying(100) NOT NULL UNIQUE,
  data_inicio date NOT NULL DEFAULT CURRENT_DATE,
  data_validade date NOT NULL,
  plano character varying(50) DEFAULT 'BASICO',
  max_usuarios integer DEFAULT 5,
  max_terminais integer DEFAULT 2,
  ativo boolean DEFAULT true,
  observacoes text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- ============================================
-- TABELAS DE PRODUTOS E ESTOQUE
-- ============================================

CREATE TABLE IF NOT EXISTS secoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid REFERENCES empresas(id),
  codigo integer NOT NULL,
  descricao character varying(255) NOT NULL,
  ativo boolean DEFAULT true,
  ordem integer DEFAULT 0,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS grupos (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo integer NOT NULL,
  descricao text NOT NULL,
  secao_id uuid REFERENCES secoes(id),
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subgrupos (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo integer NOT NULL,
  descricao text NOT NULL,
  grupo_id bigint REFERENCES grupos(id),
  secao_id uuid REFERENCES secoes(id),
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS familias (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  empresa_id uuid REFERENCES empresas(id) ON DELETE CASCADE,
  codigo character varying,
  nome character varying NOT NULL,
  descricao text,
  imagem_url text,
  ativa boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marcas (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo integer NOT NULL,
  nome text NOT NULL,
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS unidades (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo integer NOT NULL,
  sigla character varying(10) NOT NULL,
  descricao text NOT NULL,
  tipo_unidade character varying(20) NOT NULL,
  fator_conversao numeric(10,4) DEFAULT 1,
  ordem integer DEFAULT 0,
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ncm (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo character varying(10) NOT NULL UNIQUE,
  descricao text NOT NULL,
  aliquota_ipi numeric(5,2) DEFAULT 0,
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cest (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo character varying(10) NOT NULL UNIQUE,
  descricao text NOT NULL,
  ncm_inicio character varying(10),
  ncm_fim character varying(10),
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cfop (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo character varying(10) NOT NULL UNIQUE,
  descricao text NOT NULL,
  tipo character varying(20),
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cst_icms (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo character varying(5) NOT NULL UNIQUE,
  descricao text NOT NULL,
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cst_pis_cofins (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo character varying(5) NOT NULL UNIQUE,
  descricao text NOT NULL,
  tipo character varying(10),
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS aliquota_icms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  uf_origem character varying(2) NOT NULL,
  uf_destino character varying(2) NOT NULL,
  aliquota numeric(5,2) NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS produtos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid REFERENCES empresas(id),
  codigo character varying(50) NOT NULL,
  codigo_barras character varying(50),
  descricao character varying(255) NOT NULL,
  descricao_reduzida character varying(100),
  marca_id bigint REFERENCES marcas(id),
  secao_id uuid REFERENCES secoes(id),
  grupo_id bigint REFERENCES grupos(id),
  subgrupo_id bigint REFERENCES subgrupos(id),
  familia_id bigint REFERENCES familias(id),
  unidade_id bigint REFERENCES unidades(id),
  unidade_venda character varying(10),
  quantidade_embalagem numeric(10,3) DEFAULT 1,
  peso_bruto numeric(10,3) DEFAULT 0,
  peso_liquido numeric(10,3) DEFAULT 0,
  ncm_id bigint REFERENCES ncm(id),
  ncm character varying(10),
  cest character varying(10),
  origem character varying(5) DEFAULT '0',
  cst_icms character varying(5),
  cst_pis character varying(5),
  cst_cofins character varying(5),
  cfop_venda character varying(10),
  cfop_compra character varying(10),
  aliquota_icms numeric(5,2) DEFAULT 0,
  aliquota_pis numeric(5,2) DEFAULT 0,
  aliquota_cofins numeric(5,2) DEFAULT 0,
  aliquota_ipi numeric(5,2) DEFAULT 0,
  preco_custo numeric(15,4) DEFAULT 0,
  preco_venda numeric(15,4) DEFAULT 0,
  margem_lucro numeric(10,2) DEFAULT 0,
  estoque_minimo numeric(15,3) DEFAULT 0,
  estoque_maximo numeric(15,3) DEFAULT 0,
  estoque_atual numeric(15,3) DEFAULT 0,
  localizacao character varying(50),
  permite_fracionamento boolean DEFAULT false,
  controla_validade boolean DEFAULT false,
  controla_lote boolean DEFAULT false,
  imagem_url text,
  observacoes text,
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS produtos_codigos_barras (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  produto_id uuid REFERENCES produtos(id) ON DELETE CASCADE,
  codigo_barras character varying(50) NOT NULL,
  tipo character varying(20) DEFAULT 'EAN13',
  principal boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS produtos_lotes (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  produto_id uuid REFERENCES produtos(id) ON DELETE CASCADE,
  numero_lote character varying(50) NOT NULL,
  data_fabricacao date,
  data_validade date,
  quantidade numeric(15,3) DEFAULT 0,
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS movimentacoes_estoque (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  produto_id uuid REFERENCES produtos(id),
  tipo_movimentacao_id bigint,
  tipo character varying(20) NOT NULL,
  quantidade numeric(15,3) NOT NULL,
  quantidade_anterior numeric(15,3),
  quantidade_atual numeric(15,3),
  custo_unitario numeric(15,4),
  custo_total numeric(15,4),
  documento character varying(50),
  observacao text,
  usuario_id uuid,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tipos_movimentacao (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo integer NOT NULL,
  descricao text NOT NULL,
  tipo character varying(10) NOT NULL,
  operacao character varying(20) NOT NULL,
  afeta_estoque boolean DEFAULT true,
  exige_lote boolean DEFAULT false,
  exige_validade boolean DEFAULT false,
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reservas_estoque (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  pedido_id bigint,
  produto_id uuid REFERENCES produtos(id),
  quantidade_reservada numeric(15,3) NOT NULL,
  status character varying(20) DEFAULT 'ATIVA',
  created_at timestamp with time zone DEFAULT now(),
  liberada_at timestamp with time zone
);

-- ============================================
-- TABELAS DE PREÇOS E DESCONTOS
-- ============================================

CREATE TABLE IF NOT EXISTS tabelas_precos (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo integer NOT NULL,
  nome text NOT NULL,
  descricao text,
  percentual_acrescimo numeric(10,2) DEFAULT 0,
  percentual_desconto numeric(10,2) DEFAULT 0,
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tabelas_precos_itens (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  tabela_preco_id bigint REFERENCES tabelas_precos(id) ON DELETE CASCADE,
  produto_id uuid REFERENCES produtos(id) ON DELETE CASCADE,
  preco numeric(15,2) NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tabelas_descontos (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo character varying(20) NOT NULL,
  descricao character varying(255) NOT NULL,
  ativa boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tabelas_descontos_itens (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  tabela_desconto_id bigint REFERENCES tabelas_descontos(id) ON DELETE CASCADE,
  produto_id uuid REFERENCES produtos(id) ON DELETE CASCADE,
  desconto_percentual numeric(5,2),
  desconto_valor numeric(15,2),
  created_at timestamp with time zone DEFAULT now()
);

-- ============================================
-- TABELAS DE CLIENTES E FORNECEDORES
-- ============================================

CREATE TABLE IF NOT EXISTS clientes (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo integer NOT NULL,
  tipo_pessoa character varying(1) DEFAULT 'F',
  cpf_cnpj character varying(18),
  ie_rg character varying(20),
  nome_razao_social text NOT NULL,
  fantasia text,
  endereco text,
  numero character varying(10),
  complemento text,
  bairro character varying(100),
  cidade character varying(100),
  uf character varying(2),
  cep character varying(10),
  telefone character varying(20),
  celular character varying(20),
  email character varying(255),
  data_nascimento date,
  limite_credito numeric(15,2) DEFAULT 0,
  saldo_devedor numeric(15,2) DEFAULT 0,
  observacoes text,
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fornecedores (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo integer NOT NULL,
  tipo_pessoa character varying(1) DEFAULT 'J',
  cpf_cnpj character varying(18) NOT NULL,
  ie_rg character varying(20),
  nome_razao_social text NOT NULL,
  fantasia text,
  endereco text,
  numero character varying(10),
  complemento text,
  bairro character varying(100),
  cidade character varying(100),
  uf character varying(2),
  cep character varying(10),
  telefone character varying(20),
  celular character varying(20),
  email character varying(255),
  contato character varying(100),
  observacoes text,
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transportadoras (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo integer NOT NULL,
  tipo_pessoa character varying(1) DEFAULT 'J',
  cpf_cnpj character varying(18) NOT NULL,
  ie_rg character varying(20),
  nome_razao_social text NOT NULL,
  fantasia text,
  endereco text,
  numero character varying(10),
  complemento text,
  bairro character varying(100),
  cidade character varying(100),
  uf character varying(2),
  cep character varying(10),
  telefone character varying(20),
  celular character varying(20),
  email character varying(255),
  placa_veiculo character varying(10),
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS representantes (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo character varying(20) NOT NULL,
  nome text NOT NULL,
  cpf character varying(14),
  email character varying(255),
  telefone character varying(20),
  celular character varying(20),
  comissao_percentual numeric(5,2) DEFAULT 0,
  usuario_app character varying(50),
  senha_app character varying(255),
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS motoristas (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo integer NOT NULL,
  nome text NOT NULL,
  cpf character varying(14),
  cnh character varying(20),
  categoria_cnh character varying(5),
  validade_cnh date,
  telefone character varying(20),
  celular character varying(20),
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS limites_credito (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  cliente_id bigint REFERENCES clientes(id),
  limite_total numeric(15,2) NOT NULL,
  limite_utilizado numeric(15,2) DEFAULT 0,
  limite_disponivel numeric(15,2),
  data_analise date,
  aprovado_por character varying(100),
  observacoes text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- ============================================
-- TABELAS DE VENDAS E PDV
-- ============================================

CREATE TABLE IF NOT EXISTS caixas (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id uuid REFERENCES empresas(id),
  numero integer NOT NULL,
  descricao character varying(100),
  impressora_modelo character varying(100),
  impressora_porta character varying(100),
  impressora_velocidade integer,
  status character varying(20) DEFAULT 'FECHADO',
  operador_atual_id uuid,
  data_abertura timestamp without time zone,
  valor_abertura numeric(15,2),
  ativo boolean DEFAULT true,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS movimentos_caixa (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  caixa_id uuid REFERENCES caixas(id),
  operador_id uuid,
  tipo character varying(20) NOT NULL,
  data_abertura timestamp without time zone DEFAULT now(),
  valor_abertura numeric(15,2) DEFAULT 0,
  data_fechamento timestamp without time zone,
  valor_fechamento numeric(15,2),
  valor_sistema numeric(15,2),
  diferenca numeric(15,2),
  total_dinheiro numeric(15,2) DEFAULT 0,
  total_cartao_credito numeric(15,2) DEFAULT 0,
  total_cartao_debito numeric(15,2) DEFAULT 0,
  total_pix numeric(15,2) DEFAULT 0,
  total_outros numeric(15,2) DEFAULT 0,
  total_sangrias numeric(15,2) DEFAULT 0,
  total_suprimentos numeric(15,2) DEFAULT 0,
  total_cancelamentos numeric(15,2) DEFAULT 0,
  total_descontos numeric(15,2) DEFAULT 0,
  observacoes text,
  status character varying(20) DEFAULT 'ABERTO',
  created_at timestamp without time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sangrias (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  caixa_id uuid REFERENCES caixas(id),
  operador_id uuid,
  movimento_caixa_id uuid REFERENCES movimentos_caixa(id),
  valor numeric(15,2) NOT NULL,
  data_sangria timestamp without time zone DEFAULT now(),
  motivo text,
  destino character varying(50) DEFAULT 'TESOURARIA',
  created_at timestamp without time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS formas_pagamento (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id uuid REFERENCES empresas(id),
  codigo integer NOT NULL,
  descricao character varying(100) NOT NULL,
  tipo character varying(50) NOT NULL,
  permite_troco boolean DEFAULT false,
  ativo boolean DEFAULT true,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bandeiras_cartao (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo integer NOT NULL,
  nome text NOT NULL,
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cartoes_credito (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo integer NOT NULL,
  bandeira text NOT NULL,
  taxa_debito numeric(5,2) DEFAULT 0,
  taxa_credito_vista numeric(5,2) DEFAULT 0,
  taxa_credito_parcelado numeric(5,2) DEFAULT 0,
  dias_recebimento_debito integer DEFAULT 1,
  dias_recebimento_credito integer DEFAULT 30,
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vendas (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id uuid REFERENCES empresas(id),
  caixa_id uuid REFERENCES caixas(id),
  operador_id uuid,
  movimento_caixa_id uuid REFERENCES movimentos_caixa(id),
  numero_cupom character varying(50),
  data_venda timestamp without time zone DEFAULT now(),
  valor_subtotal numeric(15,2) NOT NULL,
  valor_desconto numeric(15,2) DEFAULT 0,
  valor_acrescimo numeric(15,2) DEFAULT 0,
  valor_total numeric(15,2) NOT NULL,
  status character varying(20) DEFAULT 'ABERTO',
  data_finalizacao timestamp without time zone,
  data_cancelamento timestamp without time zone,
  motivo_cancelamento text,
  nfce_numero integer,
  nfce_serie integer,
  nfce_chave_acesso character varying(44),
  nfce_protocolo character varying(50),
  nfce_data_autorizacao timestamp without time zone,
  nfce_xml text,
  nfce_status character varying(50),
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vendas_itens (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  venda_id uuid REFERENCES vendas(id) ON DELETE CASCADE,
  produto_id uuid REFERENCES produtos(id),
  sequencia integer NOT NULL,
  codigo_produto character varying(50),
  descricao_produto character varying(255),
  quantidade numeric(15,3) NOT NULL,
  preco_unitario numeric(15,2) NOT NULL,
  preco_total numeric(15,2) NOT NULL,
  desconto numeric(15,2) DEFAULT 0,
  acrescimo numeric(15,2) DEFAULT 0,
  preco_final numeric(15,2) NOT NULL,
  cfop character varying(10),
  cst_icms character varying(5),
  aliquota_icms numeric(5,2),
  valor_icms numeric(15,2),
  cst_pis character varying(5),
  aliquota_pis numeric(5,2),
  valor_pis numeric(15,2),
  cst_cofins character varying(5),
  aliquota_cofins numeric(5,2),
  valor_cofins numeric(15,2),
  aliquota_ipi numeric(5,2),
  valor_ipi numeric(15,2),
  cancelado boolean DEFAULT false,
  data_cancelamento timestamp without time zone,
  operador_cancelamento_id uuid,
  motivo_cancelamento text,
  created_at timestamp without time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vendas_pagamentos (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  venda_id uuid REFERENCES vendas(id) ON DELETE CASCADE,
  forma_pagamento_id uuid REFERENCES formas_pagamento(id),
  valor numeric(15,2) NOT NULL,
  tef_nsu character varying(50),
  tef_autorizacao character varying(50),
  tef_bandeira character varying(50),
  troco numeric(15,2) DEFAULT 0,
  created_at timestamp without time zone DEFAULT now()
);

-- ============================================
-- TABELAS DE PEDIDOS
-- ============================================

CREATE TABLE IF NOT EXISTS pedidos (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  numero_pedido integer NOT NULL,
  empresa_id uuid REFERENCES empresas(id),
  cliente_id bigint REFERENCES clientes(id),
  representante_id bigint REFERENCES representantes(id),
  tabela_preco_id bigint REFERENCES tabelas_precos(id),
  data_pedido date NOT NULL DEFAULT CURRENT_DATE,
  data_entrega date,
  status character varying(30) DEFAULT 'PENDENTE',
  valor_produtos numeric(15,2) DEFAULT 0,
  valor_desconto numeric(15,2) DEFAULT 0,
  valor_acrescimo numeric(15,2) DEFAULT 0,
  valor_frete numeric(15,2) DEFAULT 0,
  valor_total numeric(15,2) DEFAULT 0,
  forma_pagamento character varying(50),
  condicao_pagamento character varying(100),
  observacoes text,
  observacoes_internas text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pedidos_itens (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  pedido_id bigint REFERENCES pedidos(id) ON DELETE CASCADE,
  produto_id uuid REFERENCES produtos(id),
  sequencia integer NOT NULL,
  codigo_produto character varying(50),
  descricao_produto character varying(255),
  quantidade numeric(15,3) NOT NULL,
  preco_unitario numeric(15,2) NOT NULL,
  desconto_percentual numeric(5,2) DEFAULT 0,
  desconto_valor numeric(15,2) DEFAULT 0,
  preco_total numeric(15,2) NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pedidos_status_historico (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  pedido_id bigint REFERENCES pedidos(id) ON DELETE CASCADE,
  status_anterior character varying(30),
  status_novo character varying(30) NOT NULL,
  usuario character varying(100),
  observacao text,
  created_at timestamp with time zone DEFAULT now()
);

-- ============================================
-- TABELAS DE ROMANEIO E ENTREGAS
-- ============================================

CREATE TABLE IF NOT EXISTS romaneios (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  numero_romaneio integer NOT NULL,
  motorista_id bigint REFERENCES motoristas(id),
  data_romaneio date NOT NULL DEFAULT CURRENT_DATE,
  status character varying(30) DEFAULT 'MONTAGEM',
  total_paradas integer DEFAULT 0,
  peso_total numeric(15,3) DEFAULT 0,
  valor_total numeric(15,2) DEFAULT 0,
  observacoes text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS romaneios_pedidos (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  romaneio_id bigint REFERENCES romaneios(id) ON DELETE CASCADE,
  pedido_id bigint REFERENCES pedidos(id),
  ordem_entrega integer NOT NULL,
  cep_entrega character varying(9),
  peso numeric(15,3) DEFAULT 0,
  created_at timestamp with time zone DEFAULT now()
);

-- ============================================
-- TABELAS FINANCEIRAS
-- ============================================

CREATE TABLE IF NOT EXISTS contas_receber (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  titulo character varying(50) NOT NULL,
  numero_bancario character varying(50),
  cliente_id bigint REFERENCES clientes(id),
  cliente_nome character varying(255),
  local_cobranca character varying(255),
  data_emissao date NOT NULL,
  data_vencimento date NOT NULL,
  data_baixa date,
  valor_documento numeric(15,2) NOT NULL,
  valor_recebido_parcial numeric(15,2) DEFAULT 0,
  descontos numeric(15,2) DEFAULT 0,
  juros numeric(15,2) DEFAULT 0,
  valor_recebido numeric(15,2) DEFAULT 0,
  situacao character varying(20) DEFAULT 'ABERTO',
  observacao text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contas_pagar (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  documento character varying(50) NOT NULL,
  numero_nf character varying(50),
  fornecedor_id bigint REFERENCES fornecedores(id),
  fornecedor_nome character varying(255),
  grupo_fornecedor character varying(100),
  categoria_despesa character varying(100),
  localizar_documento character varying(255),
  data_emissao date NOT NULL,
  data_vencimento date NOT NULL,
  data_pagamento date,
  valor_documento numeric(15,2) NOT NULL,
  descontos numeric(15,2) DEFAULT 0,
  juros numeric(15,2) DEFAULT 0,
  valor_pago numeric(15,2) DEFAULT 0,
  situacao character varying(20) DEFAULT 'ABERTO',
  observacao text,
  usuario_alteracao character varying(100),
  data_alteracao date,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS locais_cobranca (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid REFERENCES empresas(id) ON DELETE CASCADE,
  codigo character varying,
  nome character varying NOT NULL,
  numero_banco character varying(10),
  nome_banco character varying(100),
  agencia character varying(20),
  conta_corrente character varying(30),
  digito_conta character varying(5),
  carteira character varying(10),
  codigo_carteira character varying(50),
  nome_cedente character varying(100),
  codigo_cedente character varying(50),
  cnpj_cedente character varying(18),
  convenio character varying(50),
  codigo_transmissao character varying(50),
  complemento character varying(50),
  impressao_boletos character varying(50),
  imprimir_boletos_empresa boolean DEFAULT false,
  modalidade character varying(50),
  layout_arquivo_remessa character varying(50),
  taxa_juros numeric DEFAULT 0,
  taxa_mora numeric DEFAULT 0,
  dias_protesto integer DEFAULT 0,
  nosso_numero_bancario character varying(50),
  mensagens_instrucoes text,
  texto_email_vencimento text,
  texto_mensagem_boleto text,
  saldo_atual numeric DEFAULT 0,
  saldo_inicial numeric DEFAULT 0,
  data_saldo_inicial date,
  valor_limite_credito numeric DEFAULT 0,
  conta_fluxo_caixa character varying(50),
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- ============================================
-- TABELAS DE TESOURARIA
-- ============================================

CREATE TABLE IF NOT EXISTS tesouraria (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id uuid REFERENCES empresas(id),
  tipo character varying(50) NOT NULL,
  origem character varying(50),
  descricao text,
  valor numeric(15,2) NOT NULL,
  sangria_id uuid REFERENCES sangrias(id),
  despesa_id uuid,
  data_movimento timestamp without time zone DEFAULT now(),
  created_at timestamp without time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tesouraria_movimentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid REFERENCES empresas(id),
  filial_id uuid REFERENCES filiais(id),
  tipo character varying(20) NOT NULL,
  categoria character varying(50),
  valor numeric NOT NULL DEFAULT 0,
  origem character varying(100),
  destino character varying(100),
  caixa_id uuid,
  conta_pagar_id uuid,
  conta_receber_id uuid,
  descricao text,
  observacao text,
  documento character varying(50),
  data_movimento date NOT NULL DEFAULT CURRENT_DATE,
  hora_movimento time NOT NULL DEFAULT CURRENT_TIME,
  usuario_id uuid,
  conferido boolean DEFAULT false,
  conferido_por uuid,
  conferido_em timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tesouraria_fechamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid REFERENCES empresas(id),
  filial_id uuid REFERENCES filiais(id),
  data_fechamento date NOT NULL,
  saldo_inicial numeric DEFAULT 0,
  total_entradas numeric DEFAULT 0,
  total_saidas numeric DEFAULT 0,
  saldo_final numeric DEFAULT 0,
  valor_conferido numeric DEFAULT 0,
  diferenca numeric DEFAULT 0,
  observacoes text,
  fechado_por uuid,
  fechado_em timestamp with time zone,
  status character varying(20) DEFAULT 'aberto',
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  UNIQUE(empresa_id, filial_id, data_fechamento)
);

-- ============================================
-- TABELAS DE INVENTÁRIO
-- ============================================

CREATE TABLE IF NOT EXISTS inventarios (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  empresa_id uuid REFERENCES empresas(id),
  codigo integer NOT NULL,
  descricao text NOT NULL,
  data_inventario date NOT NULL DEFAULT CURRENT_DATE,
  tipo character varying(20) DEFAULT 'TOTAL',
  status character varying(20) DEFAULT 'ABERTO',
  total_itens integer DEFAULT 0,
  total_contados integer DEFAULT 0,
  valor_sistema numeric(15,2) DEFAULT 0,
  valor_contado numeric(15,2) DEFAULT 0,
  diferenca_valor numeric(15,2) DEFAULT 0,
  observacoes text,
  finalizado_por character varying(100),
  finalizado_em timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inventarios_itens (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  inventario_id bigint REFERENCES inventarios(id) ON DELETE CASCADE,
  produto_id uuid REFERENCES produtos(id),
  codigo_produto character varying(50),
  descricao_produto character varying(255),
  quantidade_sistema numeric(15,3) DEFAULT 0,
  quantidade_contagem1 numeric(15,3),
  quantidade_contagem2 numeric(15,3),
  quantidade_contagem3 numeric(15,3),
  quantidade_final numeric(15,3),
  diferenca numeric(15,3),
  custo_unitario numeric(15,4),
  valor_diferenca numeric(15,2),
  status character varying(20) DEFAULT 'PENDENTE',
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inventory_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventario_id bigint REFERENCES inventarios(id),
  device_id character varying(255) NOT NULL,
  device_name character varying(255),
  operador_nome character varying(255),
  status character varying(20) DEFAULT 'ATIVO',
  total_itens_contados integer DEFAULT 0,
  ultimo_produto_contado text,
  joined_at timestamp with time zone DEFAULT now(),
  last_activity timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inventory_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventario_id bigint REFERENCES inventarios(id),
  device_id character varying(255) NOT NULL,
  operador_nome character varying(255),
  tipo_contagem character varying(20) DEFAULT 'CONTAGEM1',
  started_at timestamp with time zone DEFAULT now(),
  finished_at timestamp with time zone,
  total_itens integer DEFAULT 0,
  status character varying(20) DEFAULT 'EM_ANDAMENTO'
);

-- ============================================
-- TABELAS DE TRANSFERÊNCIAS ENTRE FILIAIS
-- ============================================

CREATE TABLE IF NOT EXISTS transferencias_filiais (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  numero_requisicao integer NOT NULL,
  numero_lote character varying(50),
  filial_origem_id bigint NOT NULL,
  filial_destino_id bigint NOT NULL,
  movimento_estoque character varying(100),
  data_saida date NOT NULL DEFAULT CURRENT_DATE,
  identificacao character varying(100),
  confirma_no_codigo boolean DEFAULT false,
  custo_total_produtos numeric(15,2) DEFAULT 0,
  total_itens integer DEFAULT 0,
  status character varying(30) DEFAULT 'INCLUIDO',
  data_baixa_estoque timestamp with time zone,
  data_recebimento timestamp with time zone,
  usuario_inclusao character varying(100),
  usuario_baixa character varying(100),
  usuario_recebimento character varying(100),
  observacoes text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transferencias_filiais_itens (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  transferencia_id bigint REFERENCES transferencias_filiais(id) ON DELETE CASCADE,
  produto_codigo character varying(50) NOT NULL,
  produto_descricao text NOT NULL,
  quantidade numeric(15,3) NOT NULL,
  unidade_estoque character varying(10),
  qtde_embalagem numeric(15,3),
  qtde_total numeric(15,3),
  unidade character varying(10),
  preco_custo numeric(15,2),
  custo_item numeric(15,2),
  preco_unitario numeric(15,2),
  valor_item numeric(15,2),
  created_at timestamp with time zone DEFAULT now()
);

-- ============================================
-- TABELAS DE COMPOSIÇÕES/COMBOS
-- ============================================

CREATE TABLE IF NOT EXISTS composicoes (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  empresa_id uuid REFERENCES empresas(id),
  codigo character varying(50) NOT NULL,
  nome text NOT NULL,
  descricao text,
  data_inicio date,
  data_fim date,
  valor_original numeric(15,2) DEFAULT 0,
  desconto_percentual numeric(5,2) DEFAULT 0,
  desconto_valor numeric(15,2) DEFAULT 0,
  valor_combo numeric(15,2) DEFAULT 0,
  destaque boolean DEFAULT false,
  ativo boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS composicoes_itens (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  composicao_id bigint REFERENCES composicoes(id) ON DELETE CASCADE,
  produto_id uuid REFERENCES produtos(id),
  quantidade numeric(15,3) NOT NULL DEFAULT 1,
  preco_unitario numeric(15,2),
  preco_total numeric(15,2),
  created_at timestamp with time zone DEFAULT now()
);

-- ============================================
-- TABELAS DE CONEXÃO REMOTA
-- ============================================

CREATE TABLE IF NOT EXISTS conexoes_remotas (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  empresa_id uuid REFERENCES empresas(id),
  codigo_sessao character varying(20) NOT NULL UNIQUE,
  nome_solicitante character varying(255),
  tipo_acesso character varying(50),
  status character varying(20) DEFAULT 'AGUARDANDO',
  data_solicitacao timestamp without time zone DEFAULT now(),
  data_aprovacao timestamp without time zone,
  data_conexao timestamp without time zone,
  data_desconexao timestamp without time zone,
  ip_solicitante character varying(50),
  navegador text,
  sistema_operacional text,
  aprovado_por uuid,
  created_at timestamp without time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS conexoes_remotas_log (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  conexao_id uuid REFERENCES conexoes_remotas(id),
  tipo_acao character varying(50) NOT NULL,
  descricao text,
  tela character varying(100),
  data_acao timestamp without time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS convites_conexao (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  codigo_acesso character varying(20) NOT NULL UNIQUE,
  nome_convite text NOT NULL,
  descricao text,
  permissoes text[],
  limite_conexoes integer DEFAULT 1,
  conexoes_utilizadas integer DEFAULT 0,
  validade_horas integer DEFAULT 24,
  expira_em timestamp with time zone,
  ativo boolean DEFAULT true,
  criado_por character varying(100),
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS solicitacoes_conexao (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  convite_id bigint REFERENCES convites_conexao(id),
  codigo_acesso character varying(20),
  nome_terminal text NOT NULL,
  ip_terminal character varying(50),
  navegador text,
  sistema_operacional text,
  senha_acesso character varying(255),
  status character varying(20) DEFAULT 'AGUARDANDO',
  motivo_rejeicao text,
  usuario_aprovador character varying(100),
  data_aprovacao timestamp with time zone,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS terminais_conectados (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  solicitacao_id bigint REFERENCES solicitacoes_conexao(id),
  nome_terminal text NOT NULL,
  ip_terminal character varying(50),
  ultima_atividade timestamp with time zone DEFAULT now(),
  status character varying(20) DEFAULT 'ONLINE',
  sessao_id character varying(100),
  permissoes text[],
  data_conexao timestamp with time zone DEFAULT now(),
  data_desconexao timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  senha_acesso character varying(20)
);

-- ============================================
-- ÍNDICES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_produtos_codigo ON produtos(codigo);
CREATE INDEX IF NOT EXISTS idx_produtos_codigo_barras ON produtos(codigo_barras);
CREATE INDEX IF NOT EXISTS idx_produtos_descricao ON produtos(descricao);
CREATE INDEX IF NOT EXISTS idx_produtos_empresa ON produtos(empresa_id);

CREATE INDEX IF NOT EXISTS idx_clientes_cpf_cnpj ON clientes(cpf_cnpj);
CREATE INDEX IF NOT EXISTS idx_clientes_nome ON clientes(nome_razao_social);

CREATE INDEX IF NOT EXISTS idx_fornecedores_cpf_cnpj ON fornecedores(cpf_cnpj);
CREATE INDEX IF NOT EXISTS idx_fornecedores_nome ON fornecedores(nome_razao_social);

CREATE INDEX IF NOT EXISTS idx_pedidos_numero ON pedidos(numero_pedido);
CREATE INDEX IF NOT EXISTS idx_pedidos_data ON pedidos(data_pedido);
CREATE INDEX IF NOT EXISTS idx_pedidos_status ON pedidos(status);
CREATE INDEX IF NOT EXISTS idx_pedidos_cliente ON pedidos(cliente_id);

CREATE INDEX IF NOT EXISTS idx_vendas_data ON vendas(data_venda);
CREATE INDEX IF NOT EXISTS idx_vendas_status ON vendas(status);

CREATE INDEX IF NOT EXISTS idx_movimentacoes_produto ON movimentacoes_estoque(produto_id);
CREATE INDEX IF NOT EXISTS idx_movimentacoes_data ON movimentacoes_estoque(created_at);

CREATE INDEX IF NOT EXISTS idx_contas_receber_vencimento ON contas_receber(data_vencimento);
CREATE INDEX IF NOT EXISTS idx_contas_receber_situacao ON contas_receber(situacao);

CREATE INDEX IF NOT EXISTS idx_contas_pagar_vencimento ON contas_pagar(data_vencimento);
CREATE INDEX IF NOT EXISTS idx_contas_pagar_situacao ON contas_pagar(situacao);

CREATE INDEX IF NOT EXISTS idx_filiais_empresa_id ON filiais(empresa_id);
CREATE INDEX IF NOT EXISTS idx_filiais_cnpj ON filiais(cnpj);

CREATE INDEX IF NOT EXISTS idx_locais_cobranca_empresa ON locais_cobranca(empresa_id);
CREATE INDEX IF NOT EXISTS idx_locais_cobranca_codigo ON locais_cobranca(codigo);

CREATE INDEX IF NOT EXISTS idx_tesouraria_movimentos_empresa ON tesouraria_movimentos(empresa_id);
CREATE INDEX IF NOT EXISTS idx_tesouraria_movimentos_data ON tesouraria_movimentos(data_movimento);

CREATE INDEX IF NOT EXISTS idx_familias_empresa_id ON familias(empresa_id);

-- ============================================
-- HABILITAR ROW LEVEL SECURITY (RLS)
-- ============================================

ALTER TABLE empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE filiais ENABLE ROW LEVEL SECURITY;
ALTER TABLE usuarios_sistema ENABLE ROW LEVEL SECURITY;
ALTER TABLE produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE fornecedores ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendas ENABLE ROW LEVEL SECURITY;
ALTER TABLE contas_receber ENABLE ROW LEVEL SECURITY;
ALTER TABLE contas_pagar ENABLE ROW LEVEL SECURITY;
ALTER TABLE locais_cobranca ENABLE ROW LEVEL SECURITY;
ALTER TABLE tesouraria_movimentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE tesouraria_fechamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE familias ENABLE ROW LEVEL SECURITY;

-- ============================================
-- POLÍTICAS RLS BÁSICAS (SELECT)
-- ============================================

CREATE POLICY "Allow select for all" ON empresas FOR SELECT USING (true);
CREATE POLICY "Allow select for all" ON filiais FOR SELECT USING (true);
CREATE POLICY "Allow select for all" ON usuarios_sistema FOR SELECT USING (true);
CREATE POLICY "Allow select for all" ON produtos FOR SELECT USING (true);
CREATE POLICY "Allow select for all" ON clientes FOR SELECT USING (true);
CREATE POLICY "Allow select for all" ON fornecedores FOR SELECT USING (true);
CREATE POLICY "Allow select for all" ON pedidos FOR SELECT USING (true);
CREATE POLICY "Allow select for all" ON vendas FOR SELECT USING (true);
CREATE POLICY "Allow select for all" ON contas_receber FOR SELECT USING (true);
CREATE POLICY "Allow select for all" ON contas_pagar FOR SELECT USING (true);
CREATE POLICY "Allow select for all" ON locais_cobranca FOR SELECT USING (true);
CREATE POLICY "Allow select for all" ON tesouraria_movimentos FOR SELECT USING (true);
CREATE POLICY "Allow select for all" ON tesouraria_fechamentos FOR SELECT USING (true);
CREATE POLICY "Allow select for all" ON familias FOR SELECT USING (true);

-- POLÍTICAS DE INSERT
CREATE POLICY "Allow insert for all" ON empresas FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow insert for all" ON filiais FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow insert for all" ON usuarios_sistema FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow insert for all" ON produtos FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow insert for all" ON clientes FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow insert for all" ON fornecedores FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow insert for all" ON pedidos FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow insert for all" ON vendas FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow insert for all" ON contas_receber FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow insert for all" ON contas_pagar FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow insert for all" ON locais_cobranca FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow insert for all" ON tesouraria_movimentos FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow insert for all" ON tesouraria_fechamentos FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow insert for all" ON familias FOR INSERT WITH CHECK (true);

-- POLÍTICAS DE UPDATE
CREATE POLICY "Allow update for all" ON empresas FOR UPDATE USING (true);
CREATE POLICY "Allow update for all" ON filiais FOR UPDATE USING (true);
CREATE POLICY "Allow update for all" ON usuarios_sistema FOR UPDATE USING (true);
CREATE POLICY "Allow update for all" ON produtos FOR UPDATE USING (true);
CREATE POLICY "Allow update for all" ON clientes FOR UPDATE USING (true);
CREATE POLICY "Allow update for all" ON fornecedores FOR UPDATE USING (true);
CREATE POLICY "Allow update for all" ON pedidos FOR UPDATE USING (true);
CREATE POLICY "Allow update for all" ON vendas FOR UPDATE USING (true);
CREATE POLICY "Allow update for all" ON contas_receber FOR UPDATE USING (true);
CREATE POLICY "Allow update for all" ON contas_pagar FOR UPDATE USING (true);
CREATE POLICY "Allow update for all" ON locais_cobranca FOR UPDATE USING (true);
CREATE POLICY "Allow update for all" ON tesouraria_movimentos FOR UPDATE USING (true);
CREATE POLICY "Allow update for all" ON tesouraria_fechamentos FOR UPDATE USING (true);
CREATE POLICY "Allow update for all" ON familias FOR UPDATE USING (true);

-- POLÍTICAS DE DELETE
CREATE POLICY "Allow delete for all" ON empresas FOR DELETE USING (true);
CREATE POLICY "Allow delete for all" ON filiais FOR DELETE USING (true);
CREATE POLICY "Allow delete for all" ON usuarios_sistema FOR DELETE USING (true);
CREATE POLICY "Allow delete for all" ON produtos FOR DELETE USING (true);
CREATE POLICY "Allow delete for all" ON clientes FOR DELETE USING (true);
CREATE POLICY "Allow delete for all" ON fornecedores FOR DELETE USING (true);
CREATE POLICY "Allow delete for all" ON pedidos FOR DELETE USING (true);
CREATE POLICY "Allow delete for all" ON vendas FOR DELETE USING (true);
CREATE POLICY "Allow delete for all" ON contas_receber FOR DELETE USING (true);
CREATE POLICY "Allow delete for all" ON contas_pagar FOR DELETE USING (true);
CREATE POLICY "Allow delete for all" ON locais_cobranca FOR DELETE USING (true);
CREATE POLICY "Allow delete for all" ON tesouraria_movimentos FOR DELETE USING (true);
CREATE POLICY "Allow delete for all" ON tesouraria_fechamentos FOR DELETE USING (true);
CREATE POLICY "Allow delete for all" ON familias FOR DELETE USING (true);

-- ============================================
-- FIM DO SCHEMA
-- ============================================
