import { slotAt } from './format'

export const hour = 60
const opening = 9 * hour
const closing = 22 * hour
export const bookingTimes = Array.from({ length: (closing - opening) / hour + 1 }, (_, index) => opening + index * hour)

export function isBookingAvailable({ date, start, end, now, occupied = [] }) {
  if (!date || start < opening || end > closing || start % hour || end % hour || end <= start) return false

  const begin = Date.parse(slotAt(date, start))
  const finish = Date.parse(slotAt(date, end))
  if (!Number.isFinite(begin) || !Number.isFinite(finish) || begin <= now) return false

  // 종료 시각은 점유에 포함하지 않아 바로 이어지는 예약이 가능하다.
  return !occupied.some((item) =>
    (item.status === 'CONFIRMED' || (item.status === 'PENDING_PAYMENT' && Date.parse(item.expiresAt) > now)) &&
    begin < Date.parse(item.endAt) && finish > Date.parse(item.startAt))
}
