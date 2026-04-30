-- Adicionar campos faltantes na tabela empresas para o cadastro completo
DO $$
BEGIN
  -- CNAE
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresas' AND column_name = 'cnae') THEN
    ALTER TABLE empresas ADD COLUMN cnae VARCHAR(10);
  END IF;

  -- Fone (telefone adicional)
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresas' AND column_name = 'fone') THEN
    ALTER TABLE empresas ADD COLUMN fone VARCHAR(20);
  END IF;

  -- Fax
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresas' AND column_name = 'fax') THEN
    ALTER TABLE empresas ADD COLUMN fax VARCHAR(20);
  END IF;

  -- Site/URL
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresas' AND column_name = 'site_url') THEN
    ALTER TABLE empresas ADD COLUMN site_url VARCHAR(255);
  END IF;

  -- Grupo Empresarial
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresas' AND column_name = 'grupo_empresarial_codigo') THEN
    ALTER TABLE empresas ADD COLUMN grupo_empresarial_codigo INTEGER;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresas' AND column_name = 'grupo_empresarial_nome') THEN
    ALTER TABLE empresas ADD COLUMN grupo_empresarial_nome VARCHAR(100);
  END IF;

  -- Identificação Filial
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresas' AND column_name = 'identificacao_filial_codigo') THEN
    ALTER TABLE empresas ADD COLUMN identificacao_filial_codigo INTEGER;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresas' AND column_name = 'identificacao_filial_nome') THEN
    ALTER TABLE empresas ADD COLUMN identificacao_filial_nome VARCHAR(100);
  END IF;

  -- Cabeçalho de Relatórios
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresas' AND column_name = 'cabecalho_relatorios') THEN
    ALTER TABLE empresas ADD COLUMN cabecalho_relatorios TEXT;
  END IF;

  -- Marketing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresas' AND column_name = 'mensagem_marketing') THEN
    ALTER TABLE empresas ADD COLUMN mensagem_marketing TEXT;
  END IF;

  -- Código/Nome (identificador da empresa)
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'empresas' AND column_name = 'codigo_nome') THEN
    ALTER TABLE empresas ADD COLUMN codigo_nome VARCHAR(100);
  END IF;
END $$;

-- Mensagem de sucesso
DO $$
BEGIN
  RAISE NOTICE 'Campos adicionados com sucesso na tabela empresas!';
END $$;
