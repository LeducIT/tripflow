// Trip types
export interface Trip {
  id: string
  user_id: string
  title: string
  end_date?: string  // Trip end date and time
  end_event_name?: string  // Custom name for the end event (if null, use translated default)
  created_at: string
}

export type TripUpdate = Partial<Pick<Trip, 'title' | 'end_date' | 'end_event_name'>>

export enum EventType {
  REGULAR = 'regular'
}

export interface TripEvent {
  id: string
  trip_id: string
  title: string
  type: EventType
  duration_minutes?: number
  order_index: number   // Maps to database column and used for sorting
  created_at: string
  start_time?: string // Calculated based on trip end_date and event durations
}

export type TripEventCreate = Omit<TripEvent, 'id' | 'created_at'>

export type TripEventUpdate = Partial<Omit<TripEvent, 'id' | 'trip_id' | 'created_at'>>

// User types
export interface User {
  id: string
  email: string
  display_name?: string
}

// Locale types
export type Locale = 'en' | 'fr' 