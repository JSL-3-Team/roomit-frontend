import { languages, translate } from '../i18n/language'

export function won(amount, locale = 'ko-KR') {
  if (typeof amount !== 'number') return translate(locale.slice(0, 2), '확인 중')
  if (locale === 'ko-KR') return amount.toLocaleString(locale) + '원'
  if (locale === 'ja-JP') return amount.toLocaleString(locale) + 'ウォン'
  return amount.toLocaleString(locale, { style: 'currency', currency: 'KRW' })
}

const seoulDate = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: 'Asia/Seoul' })
const seoulTime = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' })
const dateFormats = new Map(Object.values(languages).map(({ locale }) => [
  locale, new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'Asia/Seoul' }),
]))
export const today = () => seoulDate.format(new Date())
// 오늘을 포함해 4주(28일) 안에 시작하는 예약만 받는다.
export function lastBookingDate() {
  const date = new Date(today() + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + 27)
  return date.toISOString().slice(0, 10)
}
export const dateLabel = (date, locale = 'ko-KR') => (dateFormats.get(locale) ?? dateFormats.get('ko-KR')).format(new Date(date))
export const hoursLabel = (start, end) => seoulTime.format(new Date(start)) + '–' + seoulTime.format(new Date(end))
export const slotLabel = (minutes) => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
export const currentTimestamp = () => Date.now()
export function slotAt(date, minutes) {
  if (minutes < 24 * 60) return date + 'T' + slotLabel(minutes) + ':00+09:00'
  // 24:00은 다음 날 00:00으로 보낸다.
  const next = new Date(date + 'T00:00:00Z')
  next.setUTCDate(next.getUTCDate() + 1)
  return next.toISOString().slice(0, 10) + 'T' + slotLabel(minutes - 24 * 60) + ':00+09:00'
}

export const statusLabels = {
  PENDING_APPROVAL: '승인 대기',
  PENDING_PAYMENT: '결제 대기', PAID: '결제 완료 · 예약 확인 중', CONFIRMED: '예약 확정',
  READY: '결제 대기', IN_PROGRESS: '결제 진행 중', CANCEL_IN_PROGRESS: '취소 진행 중',
  NO_SHOW: '미이용', CANCELED: '취소 완료', EXPIRED: '기간 만료', DONE: '결제 완료', FAILED: '결제 실패', COMPLETED: '이용 완료',
}
