-- =====================================================
-- TRIGGER: Criar operador ao criar usuário no auth
-- =====================================================

CREATE OR REPLACE FUNCTION criar_operador_ao_signup()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_empresa_id UUID;
BEGIN
  -- Buscar a primeira empresa ativa (em produção, isso viria do contexto)
  SELECT id INTO v_empresa_id FROM empresas WHERE ativo = true LIMIT 1;
  
  -- Se não houver empresa, criar uma padrão
  IF v_empresa_id IS NULL THEN
    INSERT INTO empresas (
      razao_social,
      nome_fantasia,
      cnpj,
      regime_tributario,
      crt,
      ativo
    ) VALUES (
      'Empresa Padrão',
      'Loja 1',
      '00.000.000/0000-00',
      'SIMPLES_NACIONAL',
      '1',
      true
    ) RETURNING id INTO v_empresa_id;
  END IF;
  
  -- Criar operador
  INSERT INTO operadores (
    id,
    empresa_id,
    codigo,
    nome,
    cpf,
    nivel_acesso,
    perm_abertura_caixa,
    perm_fechamento_caixa,
    perm_sangria,
    perm_cancelamento_item,
    perm_cancelamento_cupom,
    perm_desconto,
    perm_consulta_preco,
    perm_edicao_cadastros,
    perm_relatorios,
    ativo
  ) VALUES (
    NEW.id,
    v_empresa_id,
    COALESCE(NEW.raw_user_meta_data ->> 'codigo', 'OP' || LPAD(FLOOR(RANDOM() * 999 + 1)::TEXT, 3, '0')),
    COALESCE(NEW.raw_user_meta_data ->> 'nome', NEW.email),
    NEW.raw_user_meta_data ->> 'cpf',
    COALESCE(NEW.raw_user_meta_data ->> 'nivel_acesso', 'OPERADOR'),
    CASE WHEN COALESCE(NEW.raw_user_meta_data ->> 'nivel_acesso', 'OPERADOR') IN ('GERENTE', 'SUPERVISOR') THEN true ELSE false END,
    CASE WHEN COALESCE(NEW.raw_user_meta_data ->> 'nivel_acesso', 'OPERADOR') IN ('GERENTE', 'SUPERVISOR') THEN true ELSE false END,
    CASE WHEN COALESCE(NEW.raw_user_meta_data ->> 'nivel_acesso', 'OPERADOR') IN ('GERENTE', 'SUPERVISOR') THEN true ELSE false END,
    CASE WHEN COALESCE(NEW.raw_user_meta_data ->> 'nivel_acesso', 'OPERADOR') IN ('GERENTE', 'SUPERVISOR') THEN true ELSE false END,
    CASE WHEN COALESCE(NEW.raw_user_meta_data ->> 'nivel_acesso', 'OPERADOR') = 'GERENTE' THEN true ELSE false END,
    true,
    true,
    CASE WHEN COALESCE(NEW.raw_user_meta_data ->> 'nivel_acesso', 'OPERADOR') IN ('GERENTE', 'SUPERVISOR') THEN true ELSE false END,
    CASE WHEN COALESCE(NEW.raw_user_meta_data ->> 'nivel_acesso', 'OPERADOR') IN ('GERENTE', 'SUPERVISOR') THEN true ELSE false END,
    true
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Remover trigger anterior se existir
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Criar novo trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION criar_operador_ao_signup();
