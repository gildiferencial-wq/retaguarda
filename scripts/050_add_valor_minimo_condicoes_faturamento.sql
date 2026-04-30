-- Script para adicionar campo valor_minimo às condições de faturamento
-- e campos para workflow de análise de crédito nos pedidos

-- 1. Adicionar campo valor_minimo na tabela condicoes_faturamento
ALTER TABLE public.condicoes_faturamento 
ADD COLUMN IF NOT EXISTS valor_minimo DECIMAL(15,2) DEFAULT 0;

-- 2. Adicionar campos para workflow de análise de crédito em pedidos_representantes
ALTER TABLE public.pedidos_representantes
ADD COLUMN IF NOT EXISTS mensagem_representante TEXT,
ADD COLUMN IF NOT EXISTS condicao_faturamento_id BIGINT REFERENCES public.condicoes_faturamento(id),
ADD COLUMN IF NOT EXISTS prazo_fora_limite BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS motivo_devolucao TEXT,
ADD COLUMN IF NOT EXISTS devolvido_em TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS devolvido_por UUID,
ADD COLUMN IF NOT EXISTS historico_analise JSONB DEFAULT '[]'::jsonb;

-- 3. Atualizar registros existentes de condições de faturamento com valores mínimos sugeridos
-- À VISTA = 0 (sem mínimo)
UPDATE public.condicoes_faturamento SET valor_minimo = 0 WHERE codigo = 1;
-- 30 DIAS = 600
UPDATE public.condicoes_faturamento SET valor_minimo = 600 WHERE codigo = 2;
-- 2X SEM ENTRADA (30/60) = 1200
UPDATE public.condicoes_faturamento SET valor_minimo = 1200 WHERE codigo = 3;
-- 3X COM ENTRADA (0/30/60) = 1200
UPDATE public.condicoes_faturamento SET valor_minimo = 1200 WHERE codigo = 4;
-- 30/60/90 = 1800
UPDATE public.condicoes_faturamento SET valor_minimo = 1800 WHERE codigo = 5;
-- 7 DIAS = 300
UPDATE public.condicoes_faturamento SET valor_minimo = 300 WHERE codigo = 6;
-- 15 DIAS = 400
UPDATE public.condicoes_faturamento SET valor_minimo = 400 WHERE codigo = 7;
-- 45 DIAS = 800
UPDATE public.condicoes_faturamento SET valor_minimo = 800 WHERE codigo = 8;

-- 4. Criar índice para performance
CREATE INDEX IF NOT EXISTS idx_condicoes_faturamento_valor_minimo ON public.condicoes_faturamento(valor_minimo);

-- Comentário sobre a lógica de negócio:
-- valor_minimo = valor mínimo do pedido para usar esta condição de faturamento
-- Se pedido < valor_minimo, a condição aparece em vermelho e requer análise de crédito
-- prazo_fora_limite = true quando o representante selecionou um prazo que requer aprovação
-- mensagem_representante = justificativa do representante para uso de prazo especial
