-- Add slug to campaigns for shareable links
ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS mode TEXT DEFAULT 'deep' CHECK (mode IN ('quick', 'deep'));

-- Add pipeline stage and discovery mode to processes
ALTER TABLE processes
  ADD COLUMN IF NOT EXISTS pipeline_stage TEXT DEFAULT 'identified'
    CHECK (pipeline_stage IN ('identified', 'assessed', 'prioritized', 'approved', 'in_development', 'automated')),
  ADD COLUMN IF NOT EXISTS discovery_mode TEXT DEFAULT 'deep' CHECK (discovery_mode IN ('quick', 'deep')),
  ADD COLUMN IF NOT EXISTS review_status TEXT DEFAULT 'pending_review'
    CHECK (review_status IN ('pending_review', 'manager_reviewed', 'approved', 'needs_revision')),
  ADD COLUMN IF NOT EXISTS reviewer_notes TEXT;

-- Create index for slug lookups
CREATE INDEX IF NOT EXISTS idx_campaigns_slug ON campaigns(slug);
