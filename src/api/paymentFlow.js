import { confirmPayment, failPayment, preparePayment } from './roomit'
import { findReservation, saveReservation } from '../lib/sessionData'

const pending = new Map()

// StrictMode나 같은 화면 재진입 시 진행 중인 요청을 공유하고, 완료 결과는 탭에서 재사용한다.
function once(key, task) {
  if (!pending.has(key)) {
    const operation = Promise.resolve().then(task).finally(() => pending.delete(key))
    pending.set(key, operation)
  }
  return pending.get(key)
}

export function prepare(id, accessToken) {
  return once('prepare:' + id, async () => {
    const reservation = findReservation(id)
    if (!reservation || reservation.status !== 'PENDING_PAYMENT') throw new Error('결제 대기 중인 예약을 찾지 못했어요.')
    if (Date.parse(reservation.expiresAt) <= Date.now()) throw new Error('결제 가능 시간이 지났어요.')
    if (reservation.orderId) return reservation
    const payment = await preparePayment({ reservationId: Number(id) }, accessToken)
    const next = { ...reservation, orderId: payment.orderId, amount: payment.amount }
    saveReservation(next)
    return next
  })
}

export function resolvePaymentReturn({ reservation, payload, success, accessToken }) {
  return once('return:' + payload.orderId, async () => {
    const current = findReservation(reservation.id)
    if (!current || current.orderId !== payload.orderId) throw new Error('현재 결제 주문을 찾지 못했어요.')
    if (current.status === 'CONFIRMED') return current
    if (current.lastFailure?.orderId === payload.orderId) return current
    if (success) {
      const record = await confirmPayment(payload, accessToken)
      if (String(record?.id) !== String(current.id) || record.status !== 'CONFIRMED') {
        throw new Error('서버에서 예약 확정 상태를 확인하지 못했어요.')
      }
      const next = { ...current, ...record }
      saveReservation(next)
      return next
    }
    await failPayment(payload, accessToken)
    const next = { ...current, orderId: undefined, lastFailure: payload }
    saveReservation(next)
    return next
  })
}
