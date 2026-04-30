-- Funcao para buscar o proximo codigo de produto e EAN-8
CREATE OR REPLACE FUNCTION get_proximo_codigo_produto(p_empresa_id UUID)
RETURNS JSON AS $$
DECLARE
  v_maior_codigo BIGINT;
  v_maior_ean8_seq BIGINT;
BEGIN
  -- Buscar maior codigo numerico
  SELECT COALESCE(MAX(CAST(codigo AS BIGINT)), 0)
  INTO v_maior_codigo
  FROM produtos
  WHERE empresa_id = p_empresa_id
    AND codigo ~ '^\d+$';

  -- Buscar maior sequencial de EAN-8 (primeiros 7 digitos)
  SELECT COALESCE(MAX(CAST(SUBSTRING(codigo_barras FROM 1 FOR 7) AS BIGINT)), 0)
  INTO v_maior_ean8_seq
  FROM produtos
  WHERE empresa_id = p_empresa_id
    AND codigo_barras IS NOT NULL
    AND codigo_barras ~ '^\d{8}$';

  RETURN json_build_object(
    'maior_codigo', v_maior_codigo,
    'maior_ean8_seq', v_maior_ean8_seq
  );
END;
$$ LANGUAGE plpgsql;
