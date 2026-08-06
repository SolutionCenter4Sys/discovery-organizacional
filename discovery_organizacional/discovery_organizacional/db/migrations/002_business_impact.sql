-- Add business impact columns to scores table
ALTER TABLE scores
  ADD COLUMN IF NOT EXISTS business_impact_score NUMERIC(5,3) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS time_to_market_score SMALLINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS error_reduction_score SMALLINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS compliance_risk_score SMALLINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS customer_experience_score SMALLINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS scalability_score SMALLINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS priority_score NUMERIC(5,3) DEFAULT 0;
