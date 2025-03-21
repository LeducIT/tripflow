-- Migration to add end_event_name to trips table for custom naming of end events

-- Add end_event_name column to trips table
ALTER TABLE trips ADD COLUMN end_event_name TEXT;

-- Add a comment explaining the purpose of the column
COMMENT ON COLUMN trips.end_event_name IS 'Custom name for the end event (if NULL, use the translated default)';

-- Update the table comment to include the new field
COMMENT ON TABLE trips IS 'User trips with end_date indicating when the trip ends and optional end_event_name for custom naming the end event.'; 