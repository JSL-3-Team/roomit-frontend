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

export function prepare(id) {
  return once('prepare:' + id, async () => {
    const reservation = findReservation(id)
    if (!reservation || reservation.status !== 'PENDING_PAYMENT') throw new Error('결제 대기 중인 예약을 찾지 못했어요.')
    if (Date.parse(reservation.expiresAt) <= Date.now()) throw new Error('결제 가능 시간이 지났어요.')
    if (reservation.orderId) return reservation
    // 현재 Spring 예약 컨트롤러는 테스트 회원 1번을 사용한다.
    const payment = await preparePayment({ reservationId: Number(id), memberId: 1 })
    const next = { ...reservation, orderId: payment.orderId, amount: payment.amount }
    saveReservation(next)
    return next
  })
}

export function resolvePaymentReturn({ reservation, payload, success }) {
  return once('return:' + payload.orderId, async () => {
    const current = findReservation(reservation.id)
    if (!current || current.orderId !== payload.orderId) throw new Error('현재 결제 주문을 찾지 못했어요.')
    if (current.status === 'PAID') return current
    if (current.lastFailure?.orderId === payload.orderId) return current
    if (success) {
      await confirmPayment(payload)
      // 현재 승인 API는 결제 DONE만 반환 없이 처리한다. 예약 확정은 서버 응답에서 확인할 수 없다.
      const next = { ...current, status: 'PAID', paidAt: new Date().toISOString() }
      saveReservation(next)
      return next
    }
    await failPayment(payload)
    const next = { ...current, orderId: undefined, lastFailure: payload }
    saveReservation(next)
    return next
  })
}
