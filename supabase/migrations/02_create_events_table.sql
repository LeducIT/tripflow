-- Create events table
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  duration INTEGER NOT NULL,
  order_index INTEGER NOT NULL,
  is_start BOOLEAN DEFAULT FALSE,
  is_end BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Set up row level security
ALTER TABLE events ENABLE ROW LEVEL SECURITY;

-- Create policy to allow users to select events from their trips
CREATE POLICY events_select_policy ON events
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM trips
      WHERE trips.id = events.trip_id
      AND trips.user_id = auth.uid()
    )
  );

-- Create policy to allow users to insert events into their trips
CREATE POLICY events_insert_policy ON events
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM trips
      WHERE trips.id = events.trip_id
      AND trips.user_id = auth.uid()
    )
  );

-- Create policy to allow users to update events in their trips
CREATE POLICY events_update_policy ON events
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM trips
      WHERE trips.id = events.trip_id
      AND trips.user_id = auth.uid()
    )
  );

-- Create policy to allow users to delete events from their trips
CREATE POLICY events_delete_policy ON events
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM trips
      WHERE trips.id = events.trip_id
      AND trips.user_id = auth.uid()
    )
  );

-- Create index on trip_id for faster queries
CREATE INDEX events_trip_id_idx ON events (trip_id);

-- Create index on order for sorting
CREATE INDEX events_order_idx ON events (order_index); 