-- Criar tabela para cadastro de contadores (escritorio contabil)
CREATE TABLE IF NOT EXISTS contadores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID REFERENCES empresas(id) ON DELETE CASCADE,
  filial_id UUID REFERENCES filiais(id) ON DELETE SET NULL,
  
  -- Dados do contador/escritorio
  nome_completo VARCHAR(200) NOT NULL,
  crc VARCHAR(20) NOT NULL, -- Registro no Conselho Regional de Contabilidade
  cpf_cnpj VARCHAR(18) NOT NULL,
  razao_social_escritorio VARCHAR(200),
  
  -- Contato
  email VARCHAR(150) NOT NULL, -- Email para envio dos XMLs
  email_secundario VARCHAR(150),
  telefone VARCHAR(20),
  celular VARCHAR(20),
  
  -- Configuracoes de envio
  enviar_xml_automatico BOOLEAN DEFAULT TRUE,
  dia_envio INTEGER DEFAULT 1, -- Dia do mes para envio (1 = primeiro dia util)
  enviar_nfce BOOLEAN DEFAULT TRUE,
  enviar_nfe BOOLEAN DEFAULT TRUE,
  
  -- Controle
  ativo BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indices
CREATE INDEX IF NOT EXISTS idx_contadores_empresa ON contadores(empresa_id);
CREATE INDEX IF NOT EXISTS idx_contadores_filial ON contadores(filial_id);

-- RLS
ALTER TABLE contadores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Acesso contadores por empresa" ON contadores
  FOR ALL USING (
    empresa_id IN (
      SELECT empresa_id FROM usuarios_sistema 
      WHERE email = auth.jwt()->>'email'
    )
  );

-- Comentario
COMMENT ON TABLE contadores IS 'Cadastro de contadores/escritorios contabeis para envio de XMLs fiscais';
