import { format, formatDistanceToNowStrict } from 'date-fns'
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
 * Format a day compactly (e.g. "Fri, Mar 12" or "ven. 12 mars"), adding the year when it is not this year
 * @param dateStr - ISO date string
 * @param locale - locale code (e.g. 'en', 'fr')
 * @returns Formatted day string
 */
export function formatDay(dateStr: string, locale = 'en'): string {
  const isThisYear = new Date(dateStr).getFullYear() === new Date().getFullYear()
  if (locale === 'fr') return formatDate(dateStr, isThisYear ? 'EEE d MMM' : 'EEE d MMM yyyy', locale)
  return formatDate(dateStr, isThisYear ? 'EEE, MMM d' : 'EEE, MMM d, yyyy', locale)
}

/**
 * Format the distance from now (e.g. "in 4 days" or "dans 4 jours")
 * @param dateStr - ISO date string
 * @param locale - locale code (e.g. 'en', 'fr')
 * @returns Formatted distance string
 */
export function formatFromNow(dateStr: string, locale = 'en'): string {
  return formatDistanceToNowStrict(new Date(dateStr), {
    addSuffix: true,
    locale: locales[locale] || enUS
  })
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