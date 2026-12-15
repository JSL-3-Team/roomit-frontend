export const won = (amount) => typeof amount === 'number' ? amount.toLocaleString('ko-KR') + '원' : '확인 중'

const seoulDate = new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: 'Asia/Seoul' })
const koreanDate = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long', timeZone: 'Asia/Seoul' })
const koreanTime = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul' })
export const today = () => seoulDate.format(new Date())
export const dateLabel = (date) => koreanDate.format(new Date(date))
export const hoursLabel = (start, end) => koreanTime.format(new Date(start)) + '–' + koreanTime.format(new Date(end))
export const slotLabel = (minutes) => String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
export const currentTimestamp = () => Date.now()
export const slotAt = (date, minutes) => date + 'T' + slotLabel(minutes) + ':00+09:00'

export const statusLabels = {
  PENDING_PAYMENT: '결제 대기', PAID: '결제 완료 · 예약 확인 중', CONFIRMED: '예약 확정',
  CANCELED: '취소 완료', EXPIRED: '기간 만료', DONE: '결제 완료', FAILED: '결제 실패', COMPLETED: '이용 완료',
}
