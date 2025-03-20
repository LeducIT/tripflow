-- Add start_time to events table if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'events' AND column_name = 'start_time'
  ) THEN
    ALTER TABLE events ADD COLUMN start_time TIMESTAMP WITH TIME ZONE;
  END IF;
END $$;

-- Make the date column in trips table nullable
ALTER TABLE trips ALTER COLUMN date DROP NOT NULL;

-- Create an index on the start_time field
CREATE INDEX IF NOT EXISTS events_start_time_idx ON events (start_time);

-- Add a comment explaining the data model design
COMMENT ON TABLE events IS 'Events associated with trips. Start events and end events have special significance. The end event''s start_time is used as the trip date.'; 