import { addMinutes, format, parse, parseISO, intervalToDuration } from 'date-fns'
import type { Locale } from 'date-fns'
import { enUS, fr } from 'date-fns/locale'
import type { TripEvent } from '../types'
import { EventType } from '../types'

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
 * Format a date string to a nice human-readable format
 * Uses compact locale-specific formatting suitable for badges
 */
export function formatTime(timeString: string | null | undefined, locale: string = 'en'): string {
  if (!timeString) return ''

  try {
    const date = parseISO(timeString)
    let formatStr = ''

    // Use compact format suitable for badges
    if (locale === 'fr') {
      formatStr = 'd MMM HH:mm'
    } else {
      formatStr = 'MMM d, h:mm a'
    }

    return format(date, formatStr, {
      locale: locale === 'fr' ? fr : enUS
    })
  } catch (error) {
    console.error('Error formatting time:', error)
    return timeString // Return original if parsing fails
  }
}

/**
 * Format a duration in minutes to a human-readable string
 * Returns e.g. "2h 30m" for 150 minutes
 */
export function formatDuration(minutes: number | null | undefined, locale: string = 'en'): string {
  if (minutes === null || minutes === undefined) return ''

  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60

  // Format based on locale
  if (locale === 'fr') {
    if (hours === 0) return `${remainingMinutes}min`
    if (remainingMinutes === 0) return `${hours}h`
    return `${hours}h ${remainingMinutes}min`
  } else {
    // Default to English
    if (hours === 0) return `${remainingMinutes}m`
    if (remainingMinutes === 0) return `${hours}h`
    return `${hours}h ${remainingMinutes}m`
  }
}

/**
 * Calculate the start times for all events in a trip based on durations
 * The end event has a fixed start time, and the other events' times are calculated backwards from there
 */
export function calculateEventTimes(events: TripEvent[]): TripEvent[] {
  if (events.length === 0) return []

  // Make a copy so we don't modify the original
  const updatedEvents: TripEvent[] = JSON.parse(JSON.stringify(events))

  // Find the end event
  const endEvent = updatedEvents.find(event => event.type === EventType.END)

  // If no end event or no start time on end event, we can't calculate
  if (!endEvent || !endEvent.start_time) {
    console.warn('Cannot calculate event times: end event missing or has no start time')
    return updatedEvents
  }

  // Sort regular events by position
  const regularEvents = updatedEvents
    .filter(event => event.type === EventType.REGULAR)
    .sort((a, b) => a.position - b.position)

  if (regularEvents.length === 0) {
    return updatedEvents
  }

  let currentTime = parseISO(endEvent.start_time)

  // Work backwards from the end event, calculating start times based on durations
  // Start with the last regular event
  for (let i = regularEvents.length - 1; i >= 0; i--) {
    const event = regularEvents[i]

    // Subtract this event's duration from the current time
    if (event.duration_minutes && event.duration_minutes > 0) {
      currentTime = addMinutes(currentTime, -event.duration_minutes)
    }

    // Set the start time for this event
    event.start_time = currentTime.toISOString()
  }

  return updatedEvents
}

/**
 * Get the duration between two events in minutes
 */
export function getTimeBetween(startTime: string, endTime: string): number {
  try {
    const start = parseISO(startTime)
    const end = parseISO(endTime)

    const duration = intervalToDuration({ start, end })
    return (duration.hours || 0) * 60 + (duration.minutes || 0)
  } catch (error) {
    console.error('Error calculating time between:', error)
    return 0
  }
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