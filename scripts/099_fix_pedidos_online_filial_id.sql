-- Script para corrigir pedidos_online que não têm filial_id preenchido
-- Isso garante que cada filial veja apenas suas próprias comandas

-- Verificar quantos pedidos estão sem filial_id
SELECT COUNT(*) as sem_filial, 
       (SELECT COUNT(*) FROM pedidos_online WHERE filial_id IS NOT NULL) as com_filial
FROM pedidos_online 
WHERE filial_id IS NULL;

-- Para comandas sem filial_id, associar à primeira filial ativa da empresa
-- (isso é uma correção para dados legados)
UPDATE pedidos_online po
SET filial_id = (
  SELECT f.id 
  FROM filiais f 
  WHERE f.empresa_id = po.empresa_id 
    AND f.ativa = true 
  ORDER BY f.codigo 
  LIMIT 1
)
WHERE po.filial_id IS NULL
  AND po.origem = 'COMANDA';

-- Verificar resultado
SELECT empresa_id, filial_id, COUNT(*) as total 
FROM pedidos_online 
WHERE origem = 'COMANDA'
GROUP BY empresa_id, filial_id
ORDER BY empresa_id, filial_id;
