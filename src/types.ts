// Trip types
export interface Trip {
  id: string
  user_id: string
  title: string
  date?: string  // Now optional since we derive from end event
  created_at: string
}

export type TripUpdate = Partial<Pick<Trip, 'title'>>

export enum EventType {
  START = 'start',
  END = 'end',
  REGULAR = 'regular'
}

export interface TripEvent {
  id: string
  trip_id: string
  title: string
  type: EventType
  start_time?: string // ISO string with time - important for end events
  duration_minutes?: number // Optional for end events
  position: number
  created_at: string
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