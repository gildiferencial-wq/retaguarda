-- Adicionar campos de manifestacao na tabela nfe_entrada
ALTER TABLE nfe_entrada 
ADD COLUMN IF NOT EXISTS status_manifestacao character varying,
ADD COLUMN IF NOT EXISTS protocolo_manifestacao character varying,
ADD COLUMN IF NOT EXISTS data_manifestacao timestamp with time zone;

-- Comentarios
COMMENT ON COLUMN nfe_entrada.status_manifestacao IS 'Codigo do evento: 210210=Ciencia, 210200=Confirmacao, 210220=Desconhecimento, 210240=Nao Realizada';
COMMENT ON COLUMN nfe_entrada.protocolo_manifestacao IS 'Protocolo retornado pelo SEFAZ apos manifestacao';
COMMENT ON COLUMN nfe_entrada.data_manifestacao IS 'Data/hora da manifestacao';
