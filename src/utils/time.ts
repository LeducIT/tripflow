import { addMinutes, format, parse, parseISO } from 'date-fns'
import type { Locale } from 'date-fns'
import { enUS, fr } from 'date-fns/locale'
import type { TripEvent } from '../types'

// Locale mapping
const locales: Record<string, Locale> = {
  en: enUS,
  fr
}

/**
 * Calculate end time of an event based on its start time and duration
 */
export function calculateEndTime(startTimeStr: string, durationMinutes: number): string {
  try {
    const startTime = parseISO(startTimeStr)
    const endTime = addMinutes(startTime, durationMinutes)
    return endTime.toISOString()
  } catch (error) {
    console.error('Error calculating end time:', error)
    return startTimeStr // Return original if error
  }
}

/**
 * Format a time string according to the current locale
 */
export function formatTime(timeStr: string, locale: string = 'en'): string {
  try {
    const time = parseISO(timeStr)
    const dateLocale = locales[locale] || enUS
    return format(time, 'p', { locale: dateLocale })
  } catch (error) {
    console.error('Error formatting time:', error)
    return timeStr
  }
}

/**
 * Format a duration in minutes to a human-readable format
 */
export function formatDuration(minutes: number, locale: string = 'en'): string {
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60

  if (locale === 'fr') {
    if (hours === 0) {
      return `${remainingMinutes} min`
    } else if (remainingMinutes === 0) {
      return hours === 1 ? `${hours} heure` : `${hours} heures`
    } else {
      const hourStr = hours === 1 ? `${hours} heure` : `${hours} heures`
      return `${hourStr} ${remainingMinutes} min`
    }
  } else {
    // English
    if (hours === 0) {
      return `${remainingMinutes} min`
    } else if (remainingMinutes === 0) {
      return hours === 1 ? `${hours} hour` : `${hours} hours`
    } else {
      const hourStr = hours === 1 ? `${hours} hour` : `${hours} hours`
      return `${hourStr} ${remainingMinutes} min`
    }
  }
}

/**
 * Calculate and update all event times based on trip date and events sequence
 */
export function calculateEventTimes(
  tripDate: string,
  events: TripEvent[]
): TripEvent[] {
  if (!events.length) return []

  // Sort by position
  const sortedEvents = [...events].sort((a, b) => a.position - b.position)

  // Find start event
  const startEvent = sortedEvents.find(e => e.type === 'start')
  if (!startEvent) return sortedEvents

  // Initialize with trip start date/time
  let currentDateTime = startEvent.start_time || `${tripDate}T09:00:00.000Z` // Default to 9 AM

  // Update start event with currentDateTime if not set
  if (!startEvent.start_time) {
    startEvent.start_time = currentDateTime
  }

  // Process all events in sequence
  return sortedEvents.map(event => {
    // Skip the start event as we've already handled it
    if (event.id === startEvent.id) return event

    // For regular events with duration, calculate times based on previous event
    if (event.type === 'regular' && event.duration_minutes) {
      event.start_time = currentDateTime
      currentDateTime = calculateEndTime(currentDateTime, event.duration_minutes)
    }

    // For end event, just set the time
    if (event.type === 'end') {
      event.start_time = currentDateTime
    }

    return event
  })
}

/**
 * Parse a time string from an input field
 */
export function parseTimeInput(timeStr: string, dateStr: string): string {
  try {
    // Expected format: HH:MM (24-hour)
    const [hours, minutes] = timeStr.split(':').map(Number)

    // Create a date object with the trip date and entered time
    const date = new Date(dateStr)
    date.setHours(hours)
    date.setMinutes(minutes)

    return date.toISOString()
  } catch (error) {
    console.error('Error parsing time input:', error)
    return new Date().toISOString()
  }
} 