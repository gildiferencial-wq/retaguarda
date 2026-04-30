-- Add local_cobranca_id column to tesouraria_fechamentos if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'tesouraria_fechamentos' 
    AND column_name = 'local_cobranca_id'
  ) THEN
    ALTER TABLE tesouraria_fechamentos 
    ADD COLUMN local_cobranca_id uuid REFERENCES locais_cobranca(id);
  END IF;
END $$;
