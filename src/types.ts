// Trip types
export interface Trip {
  id: string
  user_id: string
  title: string
  date: string
  created_at: string
}

export type TripUpdate = Pick<Trip, 'title' | 'date'>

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
  start_time?: string // ISO string with time
  duration_minutes?: number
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