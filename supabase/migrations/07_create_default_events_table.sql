-- Create default_events table
CREATE TABLE IF NOT EXISTS default_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  duration INTEGER NOT NULL,
  order_index INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Set up row level security
ALTER TABLE default_events ENABLE ROW LEVEL SECURITY;

-- Create policy to allow users to select their own default events
CREATE POLICY default_events_select_policy ON default_events
  FOR SELECT
  USING (auth.uid() = user_id);

-- Create policy to allow users to insert their own default events
CREATE POLICY default_events_insert_policy ON default_events
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Create policy to allow users to update their own default events
CREATE POLICY default_events_update_policy ON default_events
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Create policy to allow users to delete their own default events
CREATE POLICY default_events_delete_policy ON default_events
  FOR DELETE
  USING (auth.uid() = user_id);

-- Create index on user_id for faster queries
CREATE INDEX default_events_user_id_idx ON default_events (user_id);

-- Create index on order for sorting
CREATE INDEX default_events_order_idx ON default_events (order_index);

-- Create trigger for updated_at
CREATE TRIGGER update_default_events_updated_at
BEFORE UPDATE ON default_events
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- Add a comment explaining the table's purpose
COMMENT ON TABLE default_events IS 'Default events that will be automatically added to new trips for each user.'; 