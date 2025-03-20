# Supabase Migrations

This directory contains SQL migrations for setting up the database schema in Supabase.

## Database Schema

The application uses two main tables:

1. `trips` - Stores trip information
2. `events` - Stores events associated with trips

## How to Use

### Local Development with Supabase CLI

1. Install the Supabase CLI according to the [official documentation](https://supabase.com/docs/guides/cli)

2. Start the local Supabase instance:
   ```bash
   supabase start
   ```

3. Apply migrations:
   ```bash
   supabase db reset
   ```

### Deploying to Supabase

1. Link your project (first time only):
   ```bash
   supabase link --project-ref your-project-ref
   ```

2. Push migrations:
   ```bash
   supabase db push
   ```

## Migrations

The migrations create the following:

1. `01_create_trips_table.sql` - Creates the trips table with RLS policies
2. `02_create_events_table.sql` - Creates the events table with RLS policies
3. `03_create_update_timestamp_function.sql` - Creates triggers to automatically update `updated_at` timestamps

## Row Level Security (RLS)

The migrations set up Row Level Security policies to ensure users can only:

- View their own trips and events
- Create trips and events for themselves
- Update their own trips and events
- Delete their own trips and events

## Database Types

TypeScript types for the database schema are in `src/types/supabase.ts`. These types are used with the Supabase client to provide type safety. 