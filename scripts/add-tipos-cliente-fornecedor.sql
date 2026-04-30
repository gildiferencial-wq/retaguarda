-- Migração: Adicionar tabela tipos_cliente_fornecedor e campos relacionados
-- Data: 2026-03-21

-- 1. Criar tabela tipos_cliente_fornecedor (compartilhada para clientes e fornecedores)
CREATE TABLE IF NOT EXISTS tipos_cliente_fornecedor (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    empresa_id UUID NOT NULL REFERENCES empresas(id),
    codigo INTEGER NOT NULL,
    descricao TEXT NOT NULL,
    aplica_cliente BOOLEAN DEFAULT true,
    aplica_fornecedor BOOLEAN DEFAULT true,
    ativo BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Criar índice para busca rápida
CREATE INDEX IF NOT EXISTS idx_tipos_cliente_fornecedor_empresa ON tipos_cliente_fornecedor(empresa_id);

-- RLS
ALTER TABLE tipos_cliente_fornecedor ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tipos_cliente_fornecedor_all" ON tipos_cliente_fornecedor;
CREATE POLICY "tipos_cliente_fornecedor_all" ON tipos_cliente_fornecedor
    FOR ALL USING (true) WITH CHECK (true);

-- 2. Adicionar campo tipo_id na tabela clientes (se não existir)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'clientes' AND column_name = 'tipo_id'
    ) THEN
        ALTER TABLE clientes ADD COLUMN tipo_id UUID REFERENCES tipos_cliente_fornecedor(id);
    END IF;
END $$;

-- 3. Adicionar campo tipo_id na tabela fornecedores (se não existir)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'fornecedores' AND column_name = 'tipo_id'
    ) THEN
        ALTER TABLE fornecedores ADD COLUMN tipo_id UUID REFERENCES tipos_cliente_fornecedor(id);
    END IF;
END $$;

-- 4. Adicionar campo codigo_barras_pix na tabela fornecedores (se não existir)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'fornecedores' AND column_name = 'codigo_barras_pix'
    ) THEN
        ALTER TABLE fornecedores ADD COLUMN codigo_barras_pix TEXT;
    END IF;
END $$;

-- Sucesso!
SELECT 'Migração tipos_cliente_fornecedor concluída com sucesso!' as resultado;
