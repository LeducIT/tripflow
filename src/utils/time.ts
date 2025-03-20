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

    // Check if date is today or tomorrow
    const today = new Date()
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)

    const timeDate = new Date(timeStr)

    const isToday = timeDate.getDate() === today.getDate() &&
      timeDate.getMonth() === today.getMonth() &&
      timeDate.getFullYear() === today.getFullYear()

    const isTomorrow = timeDate.getDate() === tomorrow.getDate() &&
      timeDate.getMonth() === tomorrow.getMonth() &&
      timeDate.getFullYear() === tomorrow.getFullYear()

    // For a different day, show date and time
    if (!isToday && !isTomorrow) {
      // Show full date and time for different days
      return format(time, 'PPp', { locale: dateLocale })
    }

    // Just show time for today and tomorrow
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
 * Calculate and update all event times based on the end event time
 * This function calculates all event times in the frontend based on:
 * 1. The end event's fixed start_time
 * 2. All regular events' durations
 * It works backwards from the end event to determine when the start event should begin.
 */
export function calculateEventTimes(
  events: TripEvent[]
): TripEvent[] {
  if (!events.length) return []

  // Sort by position
  const sortedEvents = [...events].sort((a, b) => a.position - b.position)

  // Find start and end events
  const startEvent = sortedEvents.find(e => e.type === 'start')
  const endEvent = sortedEvents.find(e => e.type === 'end')

  // If no end event or end event has no start_time, we can't calculate
  if (!endEvent || !endEvent.start_time) return sortedEvents

  // Get all regular events
  const regularEvents = sortedEvents.filter(e => e.type === 'regular' && e.duration_minutes)

  // If no start event, we can't calculate properly
  if (!startEvent) return sortedEvents

  // Clone the events to avoid mutating the originals
  const updatedEvents = [...sortedEvents].map(e => ({ ...e }))
  const updatedStartEvent = updatedEvents.find(e => e.type === 'start')
  const updatedEndEvent = updatedEvents.find(e => e.type === 'end')

  if (!updatedStartEvent || !updatedEndEvent) return sortedEvents

  // Start with the end event time
  let currentDateTime = endEvent.start_time

  // Calculate backwards through the regular events
  // We need to reverse the sorted regular events to go backwards
  const reversedRegularEvents = [...regularEvents].reverse()

  // For each regular event, calculate its start time by subtracting its duration from current time
  for (const event of reversedRegularEvents) {
    const updatedEvent = updatedEvents.find(e => e.id === event.id)
    if (updatedEvent && updatedEvent.duration_minutes) {
      // Current time is the end time of this event
      // Calculate start time by subtracting duration
      try {
        const startTime = new Date(new Date(currentDateTime).getTime() - (updatedEvent.duration_minutes * 60 * 1000))
        updatedEvent.start_time = startTime.toISOString()
        currentDateTime = updatedEvent.start_time
      } catch (error) {
        console.error('Error calculating event time:', error)
      }
    }
  }

  // Finally, set the start event time to the calculated time
  updatedStartEvent.start_time = currentDateTime

  return updatedEvents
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