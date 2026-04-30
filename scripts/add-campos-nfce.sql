-- Migration: Adicionar campos necessários para emissão de NFCe
-- Data: 2026-01-22

-- Adicionar campos de CSC (Código de Segurança do Contribuinte) para NFCe
ALTER TABLE empresas 
ADD COLUMN IF NOT EXISTS csc_nfce VARCHAR(36),
ADD COLUMN IF NOT EXISTS id_csc_nfce VARCHAR(6),
ADD COLUMN IF NOT EXISTS cnpj_software_house VARCHAR(14),
ADD COLUMN IF NOT EXISTS razao_social_software_house VARCHAR(100),
ADD COLUMN IF NOT EXISTS token_ibpt VARCHAR(100);

-- Adicionar campos também na tabela filiais para empresas com múltiplas filiais
ALTER TABLE filiais
ADD COLUMN IF NOT EXISTS csc_nfce VARCHAR(36),
ADD COLUMN IF NOT EXISTS id_csc_nfce VARCHAR(6),
ADD COLUMN IF NOT EXISTS serie_nfce INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS numero_nfce_atual INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS ambiente_nfce VARCHAR(20) DEFAULT 'homologacao';

-- Comentários explicativos
COMMENT ON COLUMN empresas.csc_nfce IS 'Código de Segurança do Contribuinte para NFCe - fornecido pela SEFAZ';
COMMENT ON COLUMN empresas.id_csc_nfce IS 'Identificador do CSC (Token) - geralmente 1 para produção';
COMMENT ON COLUMN empresas.cnpj_software_house IS 'CNPJ da empresa desenvolvedora do software';
COMMENT ON COLUMN empresas.razao_social_software_house IS 'Razão social da empresa desenvolvedora';
COMMENT ON COLUMN empresas.token_ibpt IS 'Token para consulta de impostos aproximados (IBPT)';
