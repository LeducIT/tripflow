-- Migration to simplify the trip event model by adding end_date to trips and removing special event types

-- Step 1: Add end_date to trips table if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'trips' AND column_name = 'end_date'
  ) THEN
    ALTER TABLE trips ADD COLUMN end_date TIMESTAMP WITH TIME ZONE;
  END IF;
END $$;

-- Step 2: Transfer the end event's start_time to the trip's end_date
UPDATE trips
SET end_date = events.start_time
FROM events
WHERE trips.id = events.trip_id
AND events.is_end = true
AND events.start_time IS NOT NULL;

-- Step 3: Drop the unused date column from trips
ALTER TABLE trips DROP COLUMN date;

-- Step 4: Drop the unused columns from events
ALTER TABLE events DROP COLUMN is_start;
ALTER TABLE events DROP COLUMN is_end;
ALTER TABLE events DROP COLUMN start_time;

-- Add a comment explaining the new data model design
COMMENT ON TABLE trips IS 'User trips with end_date indicating when the trip ends.';
COMMENT ON TABLE events IS 'Regular events associated with trips.';
