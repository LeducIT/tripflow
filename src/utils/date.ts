import { format } from 'date-fns'
import type { Locale } from 'date-fns'
import { enUS, fr } from 'date-fns/locale'

// Map of supported locales
const locales: Record<string, Locale> = {
  en: enUS,
  fr: fr
}

/**
 * Format a date string according to the current locale
 * @param dateStr - ISO date string
 * @param formatStr - date-fns format string
 * @param locale - locale code (e.g. 'en', 'fr')
 * @returns Formatted date string
 */
export function formatDate(dateStr: string, formatStr = 'PPP', locale = 'en'): string {
  try {
    const dateObject = new Date(dateStr)
    return format(dateObject, formatStr, {
      locale: locales[locale] || enUS
    })
  } catch (error) {
    console.error('Error formatting date:', error)
    return dateStr
  }
}

/**
 * Format a relative date (e.g. "2 days ago") according to the current locale
 * @param dateStr - ISO date string
 * @param locale - locale code (e.g. 'en', 'fr')
 * @returns Formatted relative date string
 */
export function getDateClass(dateStr: string): string {
  try {
    const now = new Date()
    const date = new Date(dateStr)

    // Past date
    if (date < now) {
      return 'text-base-content/70'
    }

    // Within a week
    const oneWeek = 7 * 24 * 60 * 60 * 1000
    if (date.getTime() - now.getTime() < oneWeek) {
      return 'text-accent'
    }

    // Future date
    return 'text-primary'
  } catch (error) {
    console.error('Error determining date class:', error)
    return 'text-base-content'
  }
}

/**
 * Format date with day of week (e.g. "Monday, January 1, 2023")
 * @param dateStr - ISO date string
 * @param locale - locale code (e.g. 'en', 'fr')
 * @returns Formatted date string with day of week
 */
export function formatDateWithDay(dateStr: string, locale = 'en'): string {
  return formatDate(dateStr, 'EEEE, PPP', locale)
}

/**
 * Format date in short format (e.g. "Jan 1, 2023")
 * @param dateStr - ISO date string
 * @param locale - locale code (e.g. 'en', 'fr')
 * @returns Formatted date string in short format
 */
export function formatDateShort(dateStr: string, locale = 'en'): string {
  return formatDate(dateStr, 'PP', locale)
}

/**
 * Format date in long format with time (e.g. "January 1, 2023 at 12:00 PM")
 * @param dateStr - ISO date string
 * @param locale - locale code (e.g. 'en', 'fr')
 * @returns Formatted date string with time
 */
export function formatDateWithTime(dateStr: string, locale = 'en'): string {
  return formatDate(dateStr, 'PPP p', locale)
} 