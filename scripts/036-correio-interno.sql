-- =====================================================
-- CORREIO INTERNO - Sistema de Chat Empresarial
-- =====================================================

-- Conversas/Salas de chat (individuais ou grupos)
CREATE TABLE IF NOT EXISTS correio_conversas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
  nome VARCHAR(100), -- Nome do grupo (null para conversas individuais)
  tipo VARCHAR(20) NOT NULL DEFAULT 'individual', -- 'individual' | 'grupo'
  criado_por UUID REFERENCES operadores(id),
  imagem_url TEXT,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Participantes das conversas
CREATE TABLE IF NOT EXISTS correio_participantes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversa_id UUID NOT NULL REFERENCES correio_conversas(id) ON DELETE CASCADE,
  operador_id UUID NOT NULL REFERENCES operadores(id) ON DELETE CASCADE,
  admin BOOLEAN DEFAULT false, -- Admin do grupo
  silenciado BOOLEAN DEFAULT false,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(conversa_id, operador_id)
);

-- Mensagens
CREATE TABLE IF NOT EXISTS correio_mensagens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversa_id UUID NOT NULL REFERENCES correio_conversas(id) ON DELETE CASCADE,
  remetente_id UUID NOT NULL REFERENCES operadores(id),
  conteudo TEXT,
  tipo VARCHAR(20) DEFAULT 'texto', -- 'texto' | 'imagem' | 'arquivo'
  arquivo_url TEXT,
  arquivo_nome VARCHAR(255),
  arquivo_tamanho INTEGER,
  agendada_para TIMESTAMPTZ, -- Data/hora para liberar a mensagem
  liberada BOOLEAN DEFAULT true, -- false = mensagem agendada ainda não liberada
  editada BOOLEAN DEFAULT false,
  deletada BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Status de leitura das mensagens
CREATE TABLE IF NOT EXISTS correio_leituras (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mensagem_id UUID NOT NULL REFERENCES correio_mensagens(id) ON DELETE CASCADE,
  operador_id UUID NOT NULL REFERENCES operadores(id) ON DELETE CASCADE,
  lido_em TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(mensagem_id, operador_id)
);

-- Notificações pendentes (para mostrar badge/popup)
CREATE TABLE IF NOT EXISTS correio_notificacoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operador_id UUID NOT NULL REFERENCES operadores(id) ON DELETE CASCADE,
  conversa_id UUID NOT NULL REFERENCES correio_conversas(id) ON DELETE CASCADE,
  mensagem_id UUID REFERENCES correio_mensagens(id) ON DELETE CASCADE,
  visualizado BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- ÍNDICES PARA PERFORMANCE
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_correio_conversas_empresa ON correio_conversas(empresa_id);
CREATE INDEX IF NOT EXISTS idx_correio_participantes_conversa ON correio_participantes(conversa_id);
CREATE INDEX IF NOT EXISTS idx_correio_participantes_operador ON correio_participantes(operador_id);
CREATE INDEX IF NOT EXISTS idx_correio_mensagens_conversa ON correio_mensagens(conversa_id);
CREATE INDEX IF NOT EXISTS idx_correio_mensagens_remetente ON correio_mensagens(remetente_id);
CREATE INDEX IF NOT EXISTS idx_correio_mensagens_agendada ON correio_mensagens(agendada_para) WHERE liberada = false;
CREATE INDEX IF NOT EXISTS idx_correio_leituras_mensagem ON correio_leituras(mensagem_id);
CREATE INDEX IF NOT EXISTS idx_correio_leituras_operador ON correio_leituras(operador_id);
CREATE INDEX IF NOT EXISTS idx_correio_notificacoes_operador ON correio_notificacoes(operador_id) WHERE visualizado = false;

-- =====================================================
-- RLS - ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE correio_conversas ENABLE ROW LEVEL SECURITY;
ALTER TABLE correio_participantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE correio_mensagens ENABLE ROW LEVEL SECURITY;
ALTER TABLE correio_leituras ENABLE ROW LEVEL SECURITY;
ALTER TABLE correio_notificacoes ENABLE ROW LEVEL SECURITY;

-- Policies para correio_conversas
DROP POLICY IF EXISTS "correio_conversas_select" ON correio_conversas;
CREATE POLICY "correio_conversas_select" ON correio_conversas FOR SELECT USING (true);

DROP POLICY IF EXISTS "correio_conversas_insert" ON correio_conversas;
CREATE POLICY "correio_conversas_insert" ON correio_conversas FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "correio_conversas_update" ON correio_conversas;
CREATE POLICY "correio_conversas_update" ON correio_conversas FOR UPDATE USING (true);

-- Policies para correio_participantes
DROP POLICY IF EXISTS "correio_participantes_select" ON correio_participantes;
CREATE POLICY "correio_participantes_select" ON correio_participantes FOR SELECT USING (true);

DROP POLICY IF EXISTS "correio_participantes_insert" ON correio_participantes;
CREATE POLICY "correio_participantes_insert" ON correio_participantes FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "correio_participantes_update" ON correio_participantes;
CREATE POLICY "correio_participantes_update" ON correio_participantes FOR UPDATE USING (true);

DROP POLICY IF EXISTS "correio_participantes_delete" ON correio_participantes;
CREATE POLICY "correio_participantes_delete" ON correio_participantes FOR DELETE USING (true);

-- Policies para correio_mensagens
DROP POLICY IF EXISTS "correio_mensagens_select" ON correio_mensagens;
CREATE POLICY "correio_mensagens_select" ON correio_mensagens FOR SELECT USING (true);

DROP POLICY IF EXISTS "correio_mensagens_insert" ON correio_mensagens;
CREATE POLICY "correio_mensagens_insert" ON correio_mensagens FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "correio_mensagens_update" ON correio_mensagens;
CREATE POLICY "correio_mensagens_update" ON correio_mensagens FOR UPDATE USING (true);

-- Policies para correio_leituras
DROP POLICY IF EXISTS "correio_leituras_select" ON correio_leituras;
CREATE POLICY "correio_leituras_select" ON correio_leituras FOR SELECT USING (true);

DROP POLICY IF EXISTS "correio_leituras_insert" ON correio_leituras;
CREATE POLICY "correio_leituras_insert" ON correio_leituras FOR INSERT WITH CHECK (true);

-- Policies para correio_notificacoes
DROP POLICY IF EXISTS "correio_notificacoes_select" ON correio_notificacoes;
CREATE POLICY "correio_notificacoes_select" ON correio_notificacoes FOR SELECT USING (true);

DROP POLICY IF EXISTS "correio_notificacoes_insert" ON correio_notificacoes;
CREATE POLICY "correio_notificacoes_insert" ON correio_notificacoes FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "correio_notificacoes_update" ON correio_notificacoes;
CREATE POLICY "correio_notificacoes_update" ON correio_notificacoes FOR UPDATE USING (true);

DROP POLICY IF EXISTS "correio_notificacoes_delete" ON correio_notificacoes;
CREATE POLICY "correio_notificacoes_delete" ON correio_notificacoes FOR DELETE USING (true);

-- =====================================================
-- HABILITAR REALTIME
-- =====================================================

ALTER PUBLICATION supabase_realtime ADD TABLE correio_mensagens;
ALTER PUBLICATION supabase_realtime ADD TABLE correio_notificacoes;

-- =====================================================
-- FUNÇÃO PARA ATUALIZAR updated_at
-- =====================================================

CREATE OR REPLACE FUNCTION update_correio_conversas_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_correio_conversas ON correio_conversas;
CREATE TRIGGER trigger_update_correio_conversas
  BEFORE UPDATE ON correio_conversas
  FOR EACH ROW
  EXECUTE FUNCTION update_correio_conversas_updated_at();

-- =====================================================
-- FUNÇÃO PARA CRIAR NOTIFICAÇÕES AUTOMATICAMENTE
-- =====================================================

CREATE OR REPLACE FUNCTION criar_notificacoes_mensagem()
RETURNS TRIGGER AS $$
BEGIN
  -- Só cria notificações se a mensagem está liberada
  IF NEW.liberada = true THEN
    -- Insere notificação para todos participantes exceto o remetente
    INSERT INTO correio_notificacoes (operador_id, conversa_id, mensagem_id)
    SELECT 
      cp.operador_id,
      NEW.conversa_id,
      NEW.id
    FROM correio_participantes cp
    WHERE cp.conversa_id = NEW.conversa_id
      AND cp.operador_id != NEW.remetente_id
      AND cp.silenciado = false;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_criar_notificacoes ON correio_mensagens;
CREATE TRIGGER trigger_criar_notificacoes
  AFTER INSERT ON correio_mensagens
  FOR EACH ROW
  EXECUTE FUNCTION criar_notificacoes_mensagem();

-- Trigger para quando mensagem agendada é liberada
CREATE OR REPLACE FUNCTION notificar_mensagem_liberada()
RETURNS TRIGGER AS $$
BEGIN
  -- Se a mensagem foi liberada (mudou de false para true)
  IF OLD.liberada = false AND NEW.liberada = true THEN
    INSERT INTO correio_notificacoes (operador_id, conversa_id, mensagem_id)
    SELECT 
      cp.operador_id,
      NEW.conversa_id,
      NEW.id
    FROM correio_participantes cp
    WHERE cp.conversa_id = NEW.conversa_id
      AND cp.operador_id != NEW.remetente_id
      AND cp.silenciado = false;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_notificar_liberada ON correio_mensagens;
CREATE TRIGGER trigger_notificar_liberada
  AFTER UPDATE ON correio_mensagens
  FOR EACH ROW
  EXECUTE FUNCTION notificar_mensagem_liberada();
