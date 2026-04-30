-- Adicionar política INSERT para tabela caixas
-- Permite que qualquer usuário autenticado ou anônimo insira caixas

-- Remove política existente se houver conflito
DROP POLICY IF EXISTS "Caixas: permitir insert" ON caixas;

-- Cria política permissiva para INSERT
CREATE POLICY "Caixas: permitir insert" ON caixas
  FOR INSERT
  WITH CHECK (true);

-- Também garante que SELECT e UPDATE funcionem
DROP POLICY IF EXISTS "Caixas: permitir select" ON caixas;
CREATE POLICY "Caixas: permitir select" ON caixas
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Caixas: permitir update" ON caixas;
CREATE POLICY "Caixas: permitir update" ON caixas
  FOR UPDATE
  USING (true);
