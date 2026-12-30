import { useI18n } from 'vue-i18n'
import { formatDate, formatDay, formatFromNow } from '../utils/date'
import { formatClock, formatDuration } from '../utils/time'

// Date, time and count formatting bound to the current language
export function useFormat() {
  const { t, locale } = useI18n()

  return {
    clock: (date: string) => formatClock(date, locale.value),
    day: (date: string) => formatDay(date, locale.value),
    shortDay: (date: string) => formatDate(date, locale.value === 'fr' ? 'd MMM' : 'MMM d', locale.value),
    month: (date: string) => formatDate(date, 'MMM', locale.value),
    dayOfMonth: (date: string) => formatDate(date, 'd', locale.value),
    fromNow: (date: string) => formatFromNow(date, locale.value),
    duration: (minutes: number) => formatDuration(minutes, locale.value),
    eventCount: (count: number) => {
      // French also uses the singular for zero
      const isSingular = count === 1 || (count === 0 && locale.value === 'fr')
      return `${count} ${t(isSingular ? 'tripDetail.eventSingular' : 'tripDetail.eventPlural')}`
    }
  }
}
