-- Migration: Add 'import' as valid discovery_mode
-- Allows processes and campaigns to use the new batch import mode

-- If discovery_mode is using a CHECK constraint, drop and recreate it
-- If it's a text column without constraints, this is a no-op on the column itself

-- Update processes: allow 'import' value in discovery_mode
DO $$
BEGIN
  -- Try to drop existing check constraint on processes.discovery_mode
  ALTER TABLE processes DROP CONSTRAINT IF EXISTS processes_discovery_mode_check;
  ALTER TABLE processes DROP CONSTRAINT IF EXISTS check_discovery_mode;

  -- Add updated check constraint
  ALTER TABLE processes ADD CONSTRAINT check_discovery_mode
    CHECK (discovery_mode IN ('quick', 'deep', 'import'));
EXCEPTION
  WHEN others THEN
    NULL; -- Column may not have a constraint, that's fine
END $$;

-- Update campaigns: allow 'import' value in mode
DO $$
BEGIN
  ALTER TABLE campaigns DROP CONSTRAINT IF EXISTS campaigns_mode_check;
  ALTER TABLE campaigns DROP CONSTRAINT IF EXISTS check_campaign_mode;

  ALTER TABLE campaigns ADD CONSTRAINT check_campaign_mode
    CHECK (mode IN ('quick', 'deep', 'import'));
EXCEPTION
  WHEN others THEN
    NULL;
END $$;
