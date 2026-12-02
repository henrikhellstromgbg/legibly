-- Existing and scheduled jobs retain their previous execution scope.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS include_lighthouse INTEGER NOT NULL DEFAULT 0 CHECK(include_lighthouse IN (0,1));
