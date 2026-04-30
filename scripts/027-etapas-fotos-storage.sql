-- Criar bucket de storage para fotos das etapas de produção
-- Este script deve ser executado no Supabase

-- Criar bucket (se não existir)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'etapas-fotos',
  'etapas-fotos',
  true,  -- público para visualização fácil
  5242880,  -- 5MB limite por arquivo
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- Política para permitir upload (usuários autenticados ou anônimos por enquanto)
CREATE POLICY "Permitir upload etapas-fotos" ON storage.objects
  FOR INSERT
  WITH CHECK (bucket_id = 'etapas-fotos');

-- Política para permitir leitura pública
CREATE POLICY "Permitir leitura publica etapas-fotos" ON storage.objects
  FOR SELECT
  USING (bucket_id = 'etapas-fotos');

-- Política para permitir delete
CREATE POLICY "Permitir delete etapas-fotos" ON storage.objects
  FOR DELETE
  USING (bucket_id = 'etapas-fotos');

-- Atualizar tabela de fotos para usar URL do storage em vez de base64
-- A coluna 'url' agora armazenará a URL pública do storage
COMMENT ON COLUMN producao_etapas_fotos.url IS 'URL pública da imagem no Supabase Storage';
