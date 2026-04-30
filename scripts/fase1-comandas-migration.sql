-- Fase 1: Migration para Comandas

-- 1. Checkbox "Tela Touch Screen (Comanda)" por item na tabela de precos
ALTER TABLE tabelas_precos_itens
ADD COLUMN IF NOT EXISTS tela_touch_comanda boolean DEFAULT false;

-- 2. Checkbox na tabela de precos (header)
ALTER TABLE tabelas_precos
ADD COLUMN IF NOT EXISTS tela_touch_comanda boolean DEFAULT false;

-- 3. Sequencia de comanda por filial
ALTER TABLE filiais
ADD COLUMN IF NOT EXISTS sequencia_comanda integer DEFAULT 0;

-- 4. Campo origem no pedidos_online para diferenciar COMANDA de PEDIDO_ONLINE
ALTER TABLE pedidos_online
ADD COLUMN IF NOT EXISTS origem varchar(20) DEFAULT 'PEDIDO_ONLINE';

-- 5. Indice para buscar comandas por filial e origem
CREATE INDEX IF NOT EXISTS idx_pedidos_online_filial_origem 
ON pedidos_online(filial_id, origem, status);

-- 6. Campo modulo_producao no cadastro de filiais (para Fase 3)
ALTER TABLE filiais
ADD COLUMN IF NOT EXISTS modulo_producao boolean DEFAULT false;
