import { today } from './format'

export function hoursText(item, t) {
  if (!item || item.closed) return t('휴무')
  const open = item.openTime.slice(0, 5)
  const close = item.closeTime.startsWith('23:59') ? '24:00' : item.closeTime.slice(0, 5)
  return open === '00:00' && close === '24:00' ? t('24시간 운영') : `${open} – ${close}`
}

export const currentDay = () => new Date(today() + 'T00:00:00Z').getUTCDay() || 7

export function todayHours(schedule, t) {
  if (!schedule?.hours) return null
  if (schedule.holidays.some((holiday) => holiday.date === today())) return t('휴무')
  return hoursText(schedule.hours[currentDay()], t)
}
