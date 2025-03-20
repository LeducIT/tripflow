-- Create trips table
CREATE TABLE IF NOT EXISTS trips (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  date DATE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Set up row level security
ALTER TABLE trips ENABLE ROW LEVEL SECURITY;

-- Create policy to allow users to select their own trips
CREATE POLICY trips_select_policy ON trips
  FOR SELECT
  USING (auth.uid() = user_id);

-- Create policy to allow users to insert their own trips
CREATE POLICY trips_insert_policy ON trips
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Create policy to allow users to update their own trips
CREATE POLICY trips_update_policy ON trips
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Create policy to allow users to delete their own trips
CREATE POLICY trips_delete_policy ON trips
  FOR DELETE
  USING (auth.uid() = user_id);

-- Create index on user_id for faster queries
CREATE INDEX trips_user_id_idx ON trips (user_id);

-- Add an index for sorting by date
CREATE INDEX trips_date_idx ON trips (date); 