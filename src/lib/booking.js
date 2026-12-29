import { slotAt } from './format'

export const hour = 60

export function reservationStatus(item, now) {
  if (item.status === 'PENDING_APPROVAL' && Date.parse(item.startAt) <= now) return 'EXPIRED'
  if (item.status === 'PENDING_PAYMENT' && Date.parse(item.expiresAt) <= now) return 'EXPIRED'
  if (item.status === 'CONFIRMED' && Date.parse(item.endAt) <= now) return 'COMPLETED'
  return item.status
}

export const reviewPeriod = 5 * 24 * 60 * 60 * 1000
export const reservationTabs = ['upcoming', 'past', 'canceled']
export function reservationTab(item, now) {
  const status = reservationStatus(item, now)
  if (['PENDING_APPROVAL', 'PENDING_PAYMENT', 'CONFIRMED'].includes(status)) return 'upcoming'
  return ['CANCELED', 'EXPIRED'].includes(status) ? 'canceled' : 'past'
}

export function isPendingReservationCancelable(item, now) {
  return Date.parse(item.startAt) > now && (item.status === 'PENDING_APPROVAL' ||
    (item.status === 'PENDING_PAYMENT' && Date.parse(item.expiresAt) > now))
}

function minutes(time) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * hour + minutes
}

// 자정까지 영업하는 날은 서버가 마감을 23:59로 알려준다.
function closeMinutes(hours) {
  const close = minutes(hours.closeTime)
  return close === 24 * hour - 1 ? 24 * hour : close
}

export function bookingTimes(hours) {
  if (!hours || hours.closed) return []
  const start = Math.ceil(minutes(hours.openTime) / hour) * hour
  const end = Math.floor(closeMinutes(hours) / hour) * hour
  return end > start ? Array.from({ length: (end - start) / hour + 1 }, (_, index) => start + index * hour) : []
}

export function isBookingAvailable({ date, start, end, now, occupied = [], hours }) {
  if (!date || !hours || hours.closed || start < minutes(hours.openTime) || end > closeMinutes(hours) ||
    start % hour || end % hour || end <= start) return false

  const begin = Date.parse(slotAt(date, start))
  const finish = Date.parse(slotAt(date, end))
  if (!Number.isFinite(begin) || !Number.isFinite(finish) || begin <= now) return false

  // 종료 시각은 점유에 포함하지 않아 바로 이어지는 예약이 가능하다.
  return !occupied.some((item) =>
    (item.expiresAt == null || Date.parse(item.expiresAt) > now) &&
    begin < Date.parse(item.endAt) && finish > Date.parse(item.startAt))
}
